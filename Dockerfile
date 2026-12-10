# Образ приложения Nami Sushi: сборка Next.js + Prisma (SQLite) в один контейнер.
# Сборка:  docker compose build
# Запуск:  docker compose up -d

# ---------- Общая база: Node.js, pnpm и библиотеки, нужные Prisma и sharp ----------
FROM node:24-bookworm-slim AS base
# openssl нужен движку Prisma, ca-certificates — для HTTPS-запросов к Telegram и Яндексу
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
# Версия pnpm совпадает с полем packageManager в package.json
RUN npm install -g pnpm@12.3.4
WORKDIR /app

# ---------- Установка зависимостей (кэшируется, пока не меняются package.json и lock-файл) ----------
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Схема нужна, потому что postinstall запускает "prisma generate"
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN pnpm install --frozen-lockfile

# ---------- Сборка приложения ----------
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Публичный адрес сайта встраивается в сборку (для sitemap, robots и мета-тегов)
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
# Временная база только на время сборки, чтобы код не ругался на отсутствие DATABASE_URL
ENV DATABASE_URL=file:/tmp/build.db
ENV NEXT_TELEMETRY_DISABLED=1
# Ограничиваем параллельность и память сборки для серверов с 2 ГБ RAM
ARG NEXT_BUILD_CPUS=1
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
ARG NODE_OPTIONS="--max-old-space-size=1024"
ENV NODE_OPTIONS=$NODE_OPTIONS
ENV UV_THREADPOOL_SIZE=2
RUN pnpm build:lowmem

# ---------- Итоговый образ ----------
FROM base AS runner
COPY deploy/certs/russian-trusted-root.pem /app/certs/max-root.pem
ENV NODE_EXTRA_CA_CERTS=/app/certs/max-root.pem
ENV NODE_ENV=production \
  NEXT_TELEMETRY_DISABLED=1 \
  HOSTNAME=0.0.0.0 \
  PORT=3000 \
  DATABASE_URL=file:/data/nami.db
# Копируем собранное приложение вместе с node_modules (нужны prisma CLI и tsx для миграций и сида)
COPY --from=builder --chown=node:node /app ./
# Каталоги для данных: база SQLite и загруженные фото. Их подключают как тома
RUN mkdir -p /data /app/public/uploads && chown -R node:node /data /app/public/uploads
COPY --chown=node:node deploy/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
# Работаем без прав root
USER node
EXPOSE 3000
VOLUME ["/data", "/app/public/uploads"]
# Контейнер считается здоровым, если сайт отвечает на главной странице
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["./node_modules/.bin/next", "start"]
