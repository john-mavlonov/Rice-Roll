/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    // Подключаем Tailwind CSS v4: он превращает классы вроде "flex" и "p-4" в обычный CSS
    '@tailwindcss/postcss': {},
  },
}

// Экспортируем настройки для сборщика
export default config
