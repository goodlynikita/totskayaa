export const experienceLevels = [
  { id: 'start', title: 'Начинаю', description: 'Первые проекты, пока без кейсов.' },
  { id: 'practice', title: 'Уже веду клиентов', description: 'Работаю самостоятельно, могу показать примеры.' },
  { id: 'cases', title: 'Есть кейсы с цифрами', description: 'Могу показать, что изменилось благодаря моей работе.' },
] as const;

export const packages = [
  {
    id: 'content', title: 'Только контент', description: 'План, тексты, дизайн и публикации на одной площадке.',
    ranges: { start: [15_000, 25_000], practice: [20_000, 35_000], cases: [30_000, 45_000] },
  },
  {
    id: 'management', title: 'Ведение соцсети', description: 'Контент, общение с аудиторией и отчёт по одной площадке.',
    ranges: { start: [20_000, 30_000], practice: [30_000, 50_000], cases: [45_000, 70_000] },
  },
  {
    id: 'full', title: 'Расширенное ведение', description: 'Стратегия и ведение плюс ролики или вторая площадка.',
    ranges: { start: [30_000, 45_000], practice: [45_000, 65_000], cases: [60_000, 85_000] },
  },
] as const;

export const benchmarkSources = [
  { title: 'YuSMP Group', summary: 'За одну площадку в месяц у начинающего специалиста 15–30 тыс. ₽, у опытного с кейсами 40–80 тыс. ₽.', url: 'https://yusmpgroup.ru/blog/skolko-stoit-vedenie-socsetey' },
  { title: 'DS495', summary: 'За месяц ведения у фрилансера 25–45 тыс. ₽, у опытного специалиста 45–80 тыс. ₽.', url: 'https://ds495.ru/blog/vedenie-socialnyh-setey-2026' },
  { title: 'Freelancium', summary: 'За ведение одной соцсети у фрилансера 10–60 тыс. ₽ в месяц.', url: 'https://freelancium.ru/blog/skolko-stoit-smm' },
  { title: 'NE Digital', summary: 'Ориентир за ведение одной площадки частным специалистом 20–60 тыс. ₽ в месяц.', url: 'https://nedigital.ru/blog/2026/11/25/skolko-stoit-vedenie-soczialnyh-setej-v-2026-godu-czeny-na-smm-u-frilanserov-i-agentstv-tarify-i-chto-vhodit-v-stoimost/' },
] as const;

export const painPoints = [
  { id: 'price', label: 'Сложно назвать цену', hint: 'Начни с минимального чека. В уроке разбираем, из-за чего одинаковый на первый взгляд объём работы оценивается по-разному.' },
  { id: 'scope', label: 'Слишком много задач', hint: 'Зафиксируй объём работ и отдельно оцени дополнения. В уроке разбираем, как обозначить границы своей услуги.' },
  { id: 'value', label: 'Трудно показать результат', hint: 'Выбери показатели, которые можешь подтвердить. В уроке разбираем, как связать свою работу с задачей клиента.' },
  { id: 'raise', label: 'Страшно поднять чек', hint: 'Сравни действующий чек с твоим минимумом. В уроке разбираем, как объяснить клиенту стоимость своей работы.' },
] as const;

export const courseLessons = [
  { title: 'Уровень и минимальный чек', outcome: 'Посчитаешь нижнюю границу цены и поймёшь, какие проекты подходят по загрузке.' },
  { title: 'Пакеты и прайс', outcome: 'Соберёшь 2–3 пакета с понятным составом и отдельной оплатой допработ.' },
  { title: 'КП и разговор о цене', outcome: 'Подготовишь предложение и сценарий разговора о чеке, включая ответ на «дорого».' },
  { title: 'Отчёт в цифрах', outcome: 'Соберёшь отчёт, по которому клиенту понятно, что изменилось и что делать дальше.' },
];

const aestor = { source: 'Эстор', url: 'https://aestor.ru/ceny/smm/' };

export const marketPrices = [
  { title: 'Тексты для соцсетей', price: '1 000 ₽ за 3 текста', scope: 'Пример предложения фрилансера. По одному тексту до 1 000 знаков, без ведения аккаунта.', source: 'Kwork', url: 'https://kwork.ru/business-copywriting/41177736/napishu-posty-dlya-sotssetey-vk-telegram-i-drugie' },
  { title: 'SMM-аудит', price: 'от 11 000 ₽ разово', scope: 'Стартовая цена аудита у агентства.', ...aestor },
  { title: 'Монтаж из готовых кадров', price: '1 500 ₽ за ролик', scope: 'Монтаж вертикального ролика до 30 секунд из материалов клиента, с субтитрами и музыкой.', source: 'Randomness', url: 'https://randomness.agency/montazh/' },
  { title: 'Короткое видео', price: 'от 12 500 ₽ за ролик', scope: 'Стартовая цена агентства на короткие видео. Уточняй отдельно, входят ли съёмка и монтаж.', ...aestor },
  { title: 'Ведение одной площадки', price: 'от 22 000 ₽ в месяц', scope: 'У агентства ВКонтакте от 22 000 ₽, Telegram от 24 000 ₽. Цены без НДС, рекламный бюджет отдельно.', ...aestor },
  { title: 'Пакет с видео и отчётами', price: '59 900 ₽ в месяц', scope: 'В прайсе указаны 15 постов, 8 видео и отчёты. В первый месяц объём меньше из-за подготовки.', source: 'MONADE', url: 'https://monade.moscow/uslugi/smm/ceny/' },
  { title: 'Ведение с таргетированной рекламой', price: '99 900 ₽ в месяц', scope: 'Контентный пакет с настройкой и ведением рекламы. Уточняй рекламный бюджет отдельно.', source: 'MONADE', url: 'https://monade.moscow/uslugi/smm/ceny/' },
];

export const lesson = {
  title: 'Почему одному SMM платят 30 тысяч, а другому 100',
  botUrl: null as string | null,
};
