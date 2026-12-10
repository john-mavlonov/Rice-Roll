# NAMI — магазин суши (Next.js + SQLite)

NAMI — единое Next.js-приложение: витрина, каталог, корзина, оформление заказа с расчётом доставки и защищённая админ-панель. Данные хранятся в одном SQLite-файле через Prisma, поэтому отдельный сервер базы данных не нужен.

## Содержание

1. [Стек и структура проекта](#стек-и-структура-проекта)
2. [Локальный запуск](#локальный-запуск)
3. [Переменные окружения](#переменные-окружения)
4. [Установка на VPS (Ubuntu 22.04 / 24.04)](#установка-на-vps-ubuntu-2204--2404)
5. [Включение HTTPS](#включение-https)
6. [Запуск в Docker](#запуск-в-docker)
7. [Обновление сайта](#обновление-сайта)
8. [Резервные копии](#резервные-копии)
9. [Диагностика и логи](#диагностика-и-логи)
10. [Частые проблемы](#частые-проблемы)

## Стек и структура проекта

- Next.js App Router, React 19, TypeScript, Tailwind CSS 4
- SQLite + Prisma ORM
- Auth.js (Credentials) с bcrypt-хешированием паролей
- Zod для проверки входных данных
- Telegram Bot API — уведомления о заказах (опционально)
- Яндекс Геокодер и Геосаджест — подсказки адреса и расчёт доставки (опционально)

| Каталог | Что внутри |
| --- | --- |
| `app/(store)` | Страницы витрины: главная, каталог, товар, корзина, оформление, информационные страницы |
| `app/admin` | Админ-панель: заказы, меню, настройки, страницы, логи |
| `app/api` | Серверные маршруты: заказы, подсказки адреса, расчёт доставки, загрузка файлов |
| `components` | Компоненты интерфейса (`shop` — витрина, `admin` — админка, `ui` — базовые элементы) |
| `lib` | Серверная логика: доставка, геокодирование, логирование, Telegram, настройки |
| `prisma` | Схема базы, миграции и начальные данные (`seed`) |
| `deploy` | Шаблоны для systemd и Nginx |

Почти каждая строка исходного кода снабжена поясняющим комментарием на русском языке.

## Локальный запуск

Нужны Node.js 22+ и pnpm.

```bash
cp .env.example .env          # затем заполните AUTH_SECRET
pnpm install --frozen-lockfile
pnpm exec prisma migrate dev  # создаёт локальную базу prisma/dev.db
pnpm db:seed                  # демо-меню, настройки, часы работы
pnpm dev                      # http://localhost:3000
```

Seed создаёт администратора, только если заданы `ADMIN_EMAIL` и `ADMIN_PASSWORD` (пароль не короче 12 символов). Вход в админку: `/admin/login`.

## Переменные окружения

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | Путь к SQLite. Локально `file:./dev.db`, на VPS — абсолютный путь, например `file:/var/lib/nami-sushi/nami.db`. |
| `AUTH_SECRET` | Случайный секрет Auth.js, не короче 32 символов (`openssl rand -base64 32`). |
| `AUTH_TRUST_HOST` | Поставьте `true`, если приложение работает за Nginx. |
| `ADMIN_EMAIL` | Email первого администратора (нужен только при первом `db:seed`). |
| `ADMIN_PASSWORD` | Пароль первого администратора, не короче 12 символов. |
| `ADMIN_NAME` | Имя администратора (необязательно). |
| `TELEGRAM_BOT_TOKEN` | Токен Telegram-бота (необязательно). |
| `TELEGRAM_CHAT_ID` | Чат для уведомлений (необязательно). |
| `YANDEX_GEOCODER_API_KEY` | Ключ Яндекса для подсказок адреса и доставки (необязательно). |
| `NEXT_PUBLIC_SITE_URL` | Адрес сайта с `https://`, используется для sitemap и SEO. |
| `UPLOAD_DIR` | Каталог загрузок, по умолчанию `public/uploads`. |

Никогда не коммитьте `.env` и реальные ключи. На сервере храните их в `/etc/nami-sushi.env` с правами `0600`.

## Установка на VPS (Ubuntu 22.04 / 24.04)

Перед началом нужны: VPS с публичным IP, доменное имя и доступ по SSH. Ниже `example.com` замените на свой домен.

### 1. Направьте домен на сервер

В панели регистратора домена создайте A-записи на IP вашего VPS:

| Тип | Имя | Значение |
| --- | --- | --- |
| A | `@` | IP-адрес VPS |
| A | `www` | IP-адрес VPS |

Распространение DNS занимает от нескольких минут до нескольких часов. Проверьте командой `dig +short example.com`.

### 2. Подключитесь и обновите систему

```bash
ssh root@IP_ВАШЕГО_VPS
apt update && apt upgrade -y
apt install -y git curl ufw nginx sqlite3 build-essential
```

### 3. Настройте файрвол

Сначала разрешите SSH, иначе потеряете доступ к серверу.

```bash
ufw allow OpenSSH
ufw allow 'Nginx Full'   # порты 80 и 443
ufw enable
ufw status
```

### 4. Установите Node.js 22 и pnpm

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
npm install -g pnpm
node -v && pnpm -v
```

### 5. Создайте пользователя и каталоги

Приложение не должно работать от root.

```bash
adduser --system --group --home /opt/nami-sushi nami
mkdir -p /var/lib/nami-sushi /var/backups/nami-sushi
chown -R nami:nami /var/lib/nami-sushi
```

### 6. Загрузите код

```bash
git clone https://github.com/ВАШ_АККАУНТ/ВАШ_РЕПОЗИТОРИЙ.git /opt/nami-sushi
cd /opt/nami-sushi
git checkout main          # или ветку, которую хотите запускать
mkdir -p public/uploads
chown -R nami:nami /opt/nami-sushi
```

### 7. Создайте файл с секретами

```bash
nano /etc/nami-sushi.env
```

Содержимое (подставьте свои значения):

```ini
DATABASE_URL="file:/var/lib/nami-sushi/nami.db"
AUTH_SECRET="сгенерируйте: openssl rand -base64 32"
AUTH_TRUST_HOST=true
NEXT_PUBLIC_SITE_URL="https://example.com"
ADMIN_EMAIL="you@example.com"
ADMIN_PASSWORD="минимум-12-символов"
ADMIN_NAME="Владелец"
YANDEX_GEOCODER_API_KEY=""
TELEGRAM_BOT_TOKEN=""
TELEGRAM_CHAT_ID=""
```

Закройте файл от чужого чтения:

```bash
chown root:nami /etc/nami-sushi.env
chmod 640 /etc/nami-sushi.env
```

### 8. Установите зависимости, примените миграции и соберите сайт

Команды выполняются от пользователя `nami`. Переменные из файла подгружаются в сессию.

```bash
sudo -u nami -H bash -c '
  set -a; source /etc/nami-sushi.env; set +a
  cd /opt/nami-sushi
  pnpm install --frozen-lockfile
  pnpm exec prisma migrate deploy
  pnpm db:seed
  pnpm build
'
```

`db:seed` создаёт демо-меню и администратора. После успешного запуска удалите строку `ADMIN_PASSWORD` из `/etc/nami-sushi.env` — пароль уже сохранён в базе в виде хеша.

### 9. Запустите приложение как службу systemd

```bash
cp /opt/nami-sushi/deploy/nami-sushi.service /etc/systemd/system/nami-sushi.service
systemctl daemon-reload
systemctl enable --now nami-sushi
systemctl status nami-sushi
```

Проверка: `curl -I http://127.0.0.1:3000` должен вернуть `200`. Если путь к pnpm отличается от `/usr/bin/pnpm`, узнайте его командой `which pnpm` и поправьте `ExecStart` в файле службы.

### 10. Настройте Nginx (пока без HTTPS)

Создайте временный конфиг только для порта 80. Certbot сам добавит HTTPS.

```bash
nano /etc/nginx/sites-available/nami-sushi
```

```nginx
server {
    listen 80;
    server_name example.com www.example.com;
    client_max_body_size 6m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/nami-sushi /etc/nginx/sites-enabled/nami-sushi
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
```

Откройте `http://example.com` — сайт должен загрузиться.

## Включение HTTPS

Бесплатный сертификат выдаёт Let's Encrypt, утилита Certbot получает и продлевает его автоматически.

### 1. Установите Certbot

```bash
apt install -y certbot python3-certbot-nginx
```

### 2. Получите сертификат

DNS уже должен указывать на сервер, а порты 80 и 443 быть открыты.

```bash
certbot --nginx -d example.com -d www.example.com --redirect --agree-tos -m you@example.com
```

Certbot сам изменит конфиг Nginx: добавит блок `listen 443 ssl`, пути к сертификату и перенаправление с HTTP на HTTPS.

### 3. Проверьте автоматическое продление

```bash
systemctl status certbot.timer
certbot renew --dry-run
```

Сертификат действует 90 дней и продлевается автоматически за 30 дней до конца срока.

### 4. Убедитесь, что приложение знает об HTTPS

- В `/etc/nami-sushi.env` указан `NEXT_PUBLIC_SITE_URL="https://example.com"` и `AUTH_TRUST_HOST=true`.
- Nginx передаёт `X-Forwarded-Proto` (он есть в конфиге выше).
- Перезапустите службу: `systemctl restart nami-sushi`.

Проверьте в браузере, что у адреса замок, а `http://example.com` перенаправляет на `https://example.com`. Вход в админку (`/admin/login`) при HTTPS использует защищённые cookie.

### Готовый конфиг со всеми заголовками

Если хотите вручную управлять конфигом вместо Certbot, используйте шаблон `deploy/nginx.conf.example`: замените `example.com`, а сертификат сначала получите командой `certbot certonly --nginx -d example.com -d www.example.com`.

## Запуск в Docker

В проекте есть готовые `Dockerfile` и `docker-compose.yml`. Они поднимают два контейнера: приложение (миграции и первый администратор создаются автоматически) и Caddy, который принимает запросы на портах 80 и 443 и сам получает HTTPS-сертификат.

1. Установите Docker на сервер (Ubuntu): `curl -fsSL https://get.docker.com | sh`.
2. Скопируйте проект на сервер и создайте файл настроек: `cp .env.example .env`.
3. Заполните в `.env` обязательные значения:
   - `AUTH_SECRET` — случайная строка: `openssl rand -base64 32`;
   - `ADMIN_EMAIL` и `ADMIN_PASSWORD` (не короче 12 символов) — первый администратор;
   - `NEXT_PUBLIC_SITE_URL` — публичный адрес, например `https://sushi.example.com`;
   - `SITE_ADDRESS` — домен для автоматического HTTPS (`sushi.example.com`). Для проверки по IP без HTTPS оставьте `:80`;
   - по желанию `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `YANDEX_GEOCODER_API_KEY`.
4. Направьте A-запись домена на IP сервера и откройте порты 80 и 443 (`ufw allow 80,443/tcp`).
5. Запустите: `docker compose up -d --build`.
6. Проверьте: `docker compose ps` и `docker compose logs -f app`. Админка: `https://ваш-домен/admin/login`.

Данные хранятся в Docker-томах и переживают пересборку: `nami-data` (база SQLite) и `nami-uploads` (фото). Тома не удаляйте: команда `docker compose down -v` стирает базу и фото.

Обновление: `git pull && docker compose up -d --build`. Резервная копия базы: `docker compose cp app:/data/nami.db ./nami-backup.db`.

Docker не заменяет остальные способы установки: для локальной разработки по-прежнему используйте `pnpm dev`. На Windows Docker Desktop требует включённой виртуализации (WSL 2); если она недоступна, запускайте контейнер на Linux-сервере.

## Обновление сайта

```bash
cd /opt/nami-sushi
sudo -u nami git pull
sudo -u nami -H bash -c '
  set -a; source /etc/nami-sushi.env; set +a
  cd /opt/nami-sushi
  pnpm install --frozen-lockfile
  pnpm exec prisma migrate deploy
  pnpm build
'
systemctl restart nami-sushi
```

Миграции только добавляют таблицы и колонки, данные заказов и настроек сохраняются.

## Резервные копии

Копируйте базу штатной командой SQLite, а не обычным `cp`, пока сайт пишет в неё:

```bash
sqlite3 /var/lib/nami-sushi/nami.db ".backup '/var/backups/nami-sushi/nami-$(date +%F).db'"
tar -czf /var/backups/nami-sushi/uploads-$(date +%F).tar.gz -C /opt/nami-sushi public/uploads
```

Автоматизация ежедневной копией в 03:30 (`crontab -e` от root):

```cron
30 3 * * * sqlite3 /var/lib/nami-sushi/nami.db ".backup '/var/backups/nami-sushi/nami-$(date +\%F).db'" && find /var/backups/nami-sushi -type f -mtime +14 -delete
```

Периодически копируйте каталог `/var/backups/nami-sushi` на другой сервер или в облако.

## Диагностика и логи

- Журнал службы: `journalctl -u nami-sushi -f`
- Журнал Nginx: `/var/log/nginx/error.log`
- Журнал приложения в админке: раздел «Логи». События хранятся 30 дней, старые записи удаляются автоматически, список сортируется по времени, уровню и источнику.
- Проверка ключа Яндекса и Telegram: «Настройки» → кнопки «Проверить».

## Частые проблемы

| Симптом | Причина и решение |
| --- | --- |
| `502 Bad Gateway` | Служба не запущена: `systemctl status nami-sushi`, смотрите `journalctl`. |
| Сертификат не выдаётся | DNS ещё не обновился или закрыт порт 80: проверьте `dig` и `ufw status`. |
| `unable to open database file` | Нет прав на каталог базы: `chown -R nami:nami /var/lib/nami-sushi`. |
| Загрузка фото не работает | Нет прав на `public/uploads` или лимит Nginx: проверьте `chown` и `client_max_body_size`. |
| Вход в админку зацикливается | Не заданы `AUTH_SECRET` и `AUTH_TRUST_HOST=true` либо сайт открыт без HTTPS. |
| Геокодер отвечает `403` | У ключа Яндекса не включён нужный API (Геокодер, Геосаджест) или не разрешён домен. Заказ при этом оформляется с пометкой «ручная проверка адреса». |

## Проверки перед выкладкой

```bash
pnpm typecheck
pnpm build
```

### Уведомления о заказах

В разделе «Плагины → Уведомления о заказах» сохраните общий шаблон и отдельно выберите получателей Telegram и MAX. Для MAX сначала проверьте токен, нажмите «Привязать группу» и добавьте бота в тестовую группу во время ожидания. Кнопка «Тестовый заказ» отправит пример по сохранённому шаблону. Для реальных заказов явно отметьте рабочие группы и включите отправку. Передавайте токены через HTTPS или SSH-туннель к админке.

Разовая привязка использует исходящий запрос. Для постоянного получения событий укажите публичный HTTPS-адрес сайта в `NEXT_PUBLIC_SITE_URL` и случайный `MAX_WEBHOOK_SECRET` (например, вывод `openssl rand -hex 32`), затем нажмите «Получать события постоянно». При действующем webhook новые группы появляются по событиям MAX. В Docker корень для TLS MAX включён в образ.

Задания доставки записываются вместе с заказом в SQLite. Следить за каждым чатом и повторить неудачную попытку можно в карточке заказа. При статусе «Результат неизвестен» проверьте чат перед ручным повтором: сообщение могло быть принято.
