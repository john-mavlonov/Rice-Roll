/** @type {import('next').NextConfig} */
// Главный конфиг Next.js
const nextBuildCpus = Number.parseInt(process.env.NEXT_BUILD_CPUS ?? "", 10)
const hasCpuLimit = Number.isSafeInteger(nextBuildCpus) && nextBuildCpus > 0

const nextConfig = {
  // Снижаем потребление памяти при сборке и запуске на серверах с 2 ГБ RAM
  productionBrowserSourceMaps: false,
  experimental: {
    webpackMemoryOptimizations: true,
    preloadEntriesOnStart: false,
    ...(hasCpuLimit ? { cpus: nextBuildCpus, workerThreads: false } : {}),
  },
  // Скрываем заголовок X-Powered-By, чтобы не раскрывать технологию сервера
  poweredByHeader: false,
  // Настройки оптимизации изображений
  images: {
    // Отдаём современные форматы AVIF и WebP
    formats: ["image/avif", "image/webp"],
    // Кэшируем оптимизированные картинки 30 дней
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  // Заголовки безопасности для всех ответов
  async headers() {
    // Возвращаем список правил
    return [
      {
        // Правило применяется ко всем адресам
        source: "/:path*",
        // Набор заголовков
        headers: [
          // Запрещает браузеру угадывать тип файла
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Ограничивает данные о странице-источнике при переходах
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Заставляет браузер использовать только HTTPS (2 года)
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          // Запрещает встраивать сайт в чужие iframe
          { key: "X-Frame-Options", value: "DENY" },
          // Отключает камеру, микрофон и геолокацию
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ]
  },
}

// Экспортируем конфиг
export default nextConfig
