// Стартовые категории меню; загружаются в базу командой seed
export const seedCategories = [
  {
    // Название, которое видит покупатель
    name: "Фирменные роллы",
    // Часть адреса: /catalog/signature-rolls
    slug: "signature-rolls",
    // Короткое описание на карточке категории
    description: "Роллы, в которых каждая деталь на своём месте.",
    // Путь к картинке в папке public
    imageUrl: "/images/salmon-roll.png",
  },
  {
    name: "Запечённые роллы",
    slug: "baked-rolls",
    description: "Тёплые, нежные и с румяной шапочкой.",
    imageUrl: "/images/spicy-tuna.png",
  },
  {
    name: "Сеты",
    slug: "sets",
    description: "Большая компания любимых вкусов.",
    imageUrl: "/images/signature-set.png",
  },
  {
    name: "Суши и нигири",
    slug: "sushi-nigiri",
    description: "Чистый вкус рыбы и хорошо приготовленного риса.",
    imageUrl: "/images/salmon-nigiri.png",
  },
]

// Стартовые товары; каждый привязан к категории через categorySlug
export const seedProducts = [
  {
    name: "Филадельфия классик",
    // Часть адреса: /product/filadelfiya-klassik
    slug: "filadelfiya-klassik",
    // Короткое описание на карточке
    shortDescription: "Лосось, сливочный сыр и огурец — в любимой классике.",
    // Полное описание на странице товара
    description: "Собираем ролл вручную из свежего лосося, нежного сливочного сыра и хрустящего огурца. Рис заправляем собственным рисовым уксусом.",
    ingredients: "Лосось, сливочный сыр, огурец, рис, нори",
    // Вес в граммах и количество штук
    weightGrams: 260,
    pieces: 8,
    // Цены строками, чтобы не терять копейки
    price: "690.00",
    // Старая цена: если указана, на карточке появится скидка
    oldPrice: "790.00",
    // Слаг категории, к которой относится товар
    categorySlug: "signature-rolls",
    // Метки: новинка, популярное, акция
    isNew: false,
    isPopular: true,
    isPromotion: true,
    imageUrl: "/images/salmon-roll.png",
    // Описание картинки для скринридеров
    imageAlt: "Ролл с лососем на керамической тарелке",
  },
  {
    name: "Спайси тунец",
    slug: "spaisi-tunets",
    shortDescription: "Тунец, авокадо и лёгкая острота фирменного соуса.",
    description: "Сочный тунец и мягкий авокадо встречаются с деликатной остротой соуса. Послевкусие яркое, но сбалансированное.",
    ingredients: "Тунец, авокадо, рис, нори, соус спайси, кунжут",
    weightGrams: 245,
    pieces: 8,
    price: "620.00",
    // null — старой цены нет, скидка не показывается
    oldPrice: null,
    categorySlug: "signature-rolls",
    isNew: true,
    isPopular: true,
    isPromotion: false,
    imageUrl: "/images/spicy-tuna.png",
    imageAlt: "Ролл с тунцом, авокадо и кунжутом",
  },
  {
    name: "Сет NAMI",
    slug: "set-nami",
    shortDescription: "Три настроения моря для вечера в хорошей компании.",
    description: "Фирменная подборка NAMI: классическая Филадельфия, ролл с тунцом и нигири с лососем. Собираем сет непосредственно перед отправкой.",
    ingredients: "Филадельфия, спайси тунец, нигири с лососем",
    weightGrams: 780,
    pieces: 24,
    price: "1890.00",
    oldPrice: null,
    categorySlug: "sets",
    isNew: false,
    isPopular: true,
    isPromotion: false,
    imageUrl: "/images/signature-set.png",
    imageAlt: "Сет суши и роллов на керамическом блюде",
  },
  {
    name: "Нигири с лососем",
    slug: "nigiri-losos",
    shortDescription: "Два нигири с лососем и правильно заправленным рисом.",
    description: "Нежный лосось нарезаем перед подачей и укладываем на тёплый рис. В порции две штуки.",
    ingredients: "Лосось, рис, рисовый уксус",
    weightGrams: 90,
    pieces: 2,
    price: "360.00",
    oldPrice: null,
    categorySlug: "sushi-nigiri",
    isNew: false,
    isPopular: false,
    isPromotion: false,
    imageUrl: "/images/salmon-nigiri.png",
    imageAlt: "Нигири с лососем и васаби",
  },
  {
    name: "Тёплый ролл с креветкой",
    slug: "teplyi-roll-krevetka",
    shortDescription: "Креветка темпура, сливочный сыр и лёгкий соус унаги.",
    description: "Хрустящая креветка темпура внутри и нежная запечённая шапочка снаружи. Соус унаги добавляет лёгкую сладость.",
    ingredients: "Креветка, сливочный сыр, рис, нори, соус унаги, темпура",
    weightGrams: 280,
    pieces: 8,
    price: "740.00",
    oldPrice: "820.00",
    categorySlug: "baked-rolls",
    isNew: false,
    isPopular: false,
    isPromotion: true,
    imageUrl: "/images/spicy-tuna.png",
    imageAlt: "Тёплый ролл с креветкой и соусом",
  },
]
