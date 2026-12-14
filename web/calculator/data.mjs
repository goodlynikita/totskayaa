// Каталог услуг, источники цен, состав стратегии.
// Время в часах на 1 единицу. Рынок: min/max в рублях за единицу.
// info:true — цифра только для справки, в рыночную вилку не входит.

export const sources = {
  flDesign: ['FL.ru, дизайн для соцсетей', 'https://www.fl.ru/uslugi-freelancera/smm-designer/'],
  flContent: ['FL.ru, контент-маркетинг', 'https://www.fl.ru/uslugi-freelancera/kontent-marketing/'],
  profiPlan: ['Профи.ру, контент-планы', 'https://profi.ru/geo-rnd/it_freelance/kontent-plan/web/'],
  profiAudit: ['Профи.ру', 'https://profi.ru/geo-vrn/it_freelance/audit-instagram-akkaunta/'],
  profiSmm: ['Профи.ру, Москва', 'https://profi.ru/it_freelance/smm/price/'],
  fl: ['FL.ru', 'https://www.fl.ru/uslugi-freelancera/19109/targetirovannaya-reklama-vkontakte-9.html'],
  senler: ['объявление о ботах Senler', 'https://vk.ru/@traffik_internet-bot-menedzher'],
  vika: ['опыт Вики Тоцкой', null],
  profi: ['Профи.ру, Самара', 'https://profi.ru/geo-smr/krasota/semka-reels/price/'],
};

// Почасовые ставки фрилансеров (контент-менеджеры и SMM) на Профи.ру, ₽/ч.
// «Другой город»: медианы нижних и верхних границ по городам выше.
export const cities = [
  {id: 'msk', name: 'Москва', where: 'в Москве', min: 1000, max: 2950, url: 'https://profi.ru/it_freelance/kursy_kontent_menedzhera/'},
  {id: 'vrn', name: 'Воронеж', where: 'в Воронеже', min: 570, max: 2710, url: 'https://profi.ru/geo-vrn/it_freelance/smm/'},
  {id: 'kzn', name: 'Казань', where: 'в Казани', min: 1000, max: 3500, url: 'https://profi.ru/geo-kzn/it_freelance/smm/'},
  {id: 'nsk', name: 'Новосибирск', where: 'в Новосибирске', min: 1000, max: 2500, url: 'https://profi.ru/geo-nsk/it_freelance/smm/'},
  {id: 'smr', name: 'Самара', where: 'в Самаре', min: 250, max: 2000, url: 'https://profi.ru/geo-smr/it_freelance/smm/'},
  {id: 'ksdr', name: 'Краснодар', where: 'в Краснодаре', min: 500, max: 2000, url: 'https://profi.ru/geo-ksdr/it_freelance/razmeshchenie-obyavlenij/price/'},
  {id: 'ru', name: 'Другой город', where: 'в среднем по России', min: 800, max: 2600, url: null},
];
export const cityOf = id => cities.find(c => c.id === id) || cities[cities.length - 1];
export const mid = c => Math.round((c.min + c.max) / 2 / 10) * 10;
// Найм: медиана зарплаты SMM-менеджера по вакансиям hh.ru (80 460 ₽) / 168 ч
export const hire = {rate: 480, salary: 80460, url: 'https://checkroi.ru/blog/zarplata-spetsialista-po-prodvizheniyu/'};

export const platforms = ['Instagram', 'ВКонтакте', 'Telegram', 'YouTube', 'TikTok', 'Дзен'];
const video = ['Instagram', 'ВКонтакте', 'YouTube', 'TikTok', 'Дзен'];

export const strategyParts = [
  ['market', 'Анализ рынка и ниши'],
  ['pest', 'PEST-анализ'],
  ['swot', 'SWOT-анализ'],
  ['comp', 'Анализ конкурентов (вместе с ценами)'],
  ['ca', 'Анализ ЦА и интервью с клиентами'],
  ['unpack', 'Распаковка и анализ текущего проекта'],
  ['pos', 'Позиционирование'],
  ['funnel', 'Продуктовая линейка, воронка и путь клиента'],
  ['content', 'Контент-стратегия: смыслы и рубрики'],
  ['promo', 'Стратегия продвижения: каналы, форматы, блогеры'],
];

// plural: [1, 2–4, 5+]
export const groups = [
  ['plan', 'Стратегия и упаковка', 'Разовые работы, обычно в первый месяц'],
  ['content', 'Контент', 'Считается поштучно за месяц'],
  ['video', 'Видео и фото', 'Если ролик делают разные люди, отметь сценарий, съёмку и монтаж по отдельности. «Под ключ» подходит, когда всё делает один человек.'],
  ['promo', 'Продвижение', 'Рекламный бюджет и подписки на сервисы оплачивает клиент'],
  ['manage', 'Ведение и отчёты', 'Ежемесячные задачи'],
];

export const catalog = [
  {id: 'strategy', noun: 'стратегию', group: 'plan', once: true, title: 'Маркетинговая стратегия', unit: 'шт',
    hint: 'отметь, что входит', market: {min: 3000, max: 5000, label: 'на Профи.ру от 3 000–5 000 ₽, только для справки', src: 'profiSmm', info: true}, say: () => 'маркетинговая стратегия'},
  {id: 'audit', noun: 'аудит', group: 'plan', once: true, title: 'Аудит соцсетей', unit: 'шт', time: 2.5, hint: '2–3 ч',
    market: {min: 1040, max: 5000, label: 'от 1 040 ₽ в Воронеже, от 5 000 ₽ в Москве', src: 'profiAudit'}, say: () => 'аудит соцсетей'},
  {id: 'design', noun: 'оформление сообщества', group: 'plan', once: true, title: 'Оформление сообщества', unit: 'шт', time: 4, hint: '3–5 ч',
    market: {min: 2990, max: 6500, label: '2 990–6 500 ₽', src: 'flDesign'},
    say: () => 'оформление сообщества: аватар, обложка, описание, меню, закреп'},
  {id: 'lead', noun: 'лид-магнит', group: 'plan', once: true, title: 'Лид-магнит', unit: 'шт', time: 2.5, hint: '2–3 ч',
    market: {min: 2990, label: 'от 2 990 ₽ за чек-лист или гайд', src: 'flContent'}, say: n => n > 1 ? n + ' ' + pl(n, ['лид-магнит', 'лид-магнита', 'лид-магнитов']) : 'лид-магнит'},

  {id: 'plan', noun: 'контент-план', noWeek: true, group: 'content', title: 'Контент-план на месяц', unit: 'шт', time: 2, hint: 'около 2 ч',
    market: {min: 3000, max: 10000, label: '3 000–10 000 ₽', src: 'profiPlan'}, say: () => 'контент-план на месяц'},
  {id: 'copy', noun: 'текст поста', group: 'content', title: 'Текст поста', unit: 'шт', time: 0.75, hint: '30–60 мин',
    market: null,
    say: n => n === 1 ? '1 текст для поста' : n + ' ' + pl(n, ['текст', 'текста', 'текстов']) + ' для постов'},
  {id: 'postdesign', noun: 'пост', group: 'content', title: 'Оформление поста (обложка или макет)', unit: 'шт', time: 0.75, hint: '30–60 мин',
    market: null,
    say: n => n === 1 ? 'оформление 1 поста' : 'оформление ' + n + ' ' + pl(n, ['поста', 'постов', 'постов'])},
  {id: 'carousel', noun: 'карусель', group: 'content', title: 'Дизайн карусели 5–7 слайдов', unit: 'шт', time: 2, hint: 'около 2 ч',
    market: {min: 2990, max: 3970, label: '2 990–3 970 ₽', src: 'flDesign'}, say: n => n + ' ' + pl(n, ['карусель', 'карусели', 'каруселей'])},
  {id: 'storytext', noun: 'сторителлинг', group: 'content', title: 'Текст сторителлинга', unit: 'шт', time: 0.75, hint: '30–60 мин',
    market: null, say: n => n === 1 ? '1 текст для сторителлинга' : n + ' ' + pl(n, ['текст', 'текста', 'текстов']) + ' для сторителлингов'},
  {id: 'stories', noun: 'серию сторис', group: 'content', title: 'Дизайн серии сторис (7–10 кадров)', unit: 'шт', time: 1.25, hint: '1–1,5 ч',
    market: null, say: n => n + ' ' + pl(n, ['серия', 'серии', 'серий']) + ' сторис'},
  {id: 'adapt', noun: 'адаптацию', group: 'content', title: 'Адаптация публикации под другую площадку', unit: 'шт', time: 0.15, hint: '5–10 мин',
    market: null, show: p => p.platforms.length > 1,
    say: n => 'адаптация ' + n + ' ' + pl(n, ['публикации', 'публикаций', 'публикаций']) + ' под другие площадки'},

  {id: 'script', noun: 'сценарий', group: 'video', title: 'Сценарий Reels', unit: 'шт', time: 0.75, hint: '30–60 мин',
    market: {min: 1500, label: 'от 1 500 ₽', src: 'vika'}, show: p => hasAny(p, video),
    say: n => n + ' ' + pl(n, ['сценарий', 'сценария', 'сценариев']) + ' Reels'},
  {id: 'shoot', noun: 'час съёмки', countLabel: 'Сколько часов съёмки', timeLabel: 'Сколько времени уходит на 1 час съёмки вместе с дорогой и подготовкой',
    group: 'video', title: 'Видеосъёмка Reels', unit: 'час', time: 1.5, hint: 'около 1,5 ч: час съёмки и время на дорогу',
    market: {min: 1190, label: 'от 1 190 ₽ за час съёмки', src: 'profi'}, show: p => hasAny(p, video),
    say: n => n + ' ' + pl(n, ['час', 'часа', 'часов']) + ' видеосъёмки'},
  {id: 'montage', noun: 'ролик', group: 'video', title: 'Монтаж Reels', unit: 'шт', show: p => hasAny(p, video),
    variants: {
      simple: {label: 'Простой', time: 0.5, hint: 'около 30 мин', market: {min: 300, label: 'от 300 ₽', src: 'vika'}},
      complex: {label: 'Сложный', time: 1.5, hint: '1–2 ч', market: {min: 1000, max: 1500, label: '1 000–1 500 ₽', src: 'vika'}},
    },
    say: n => 'монтаж ' + n + ' ' + pl(n, ['ролика', 'роликов', 'роликов'])},
  {id: 'turnkey', noun: 'ролик', group: 'video', title: 'Reels под ключ: сценарий, съёмка, монтаж', unit: 'шт', time: 2.5, hint: '2–3 ч',
    market: {min: 2500, label: 'от 2 500 ₽', src: 'vika'}, show: p => hasAny(p, video),
    say: n => n + ' ' + pl(n, ['ролик', 'ролика', 'роликов']) + ' под ключ: сценарий, съёмка и монтаж'},
  {id: 'photo', noun: 'час съёмки', countLabel: 'Сколько часов съёмки', timeLabel: 'Сколько времени уходит на 1 час съёмки вместе с обработкой', group: 'video', title: 'Контент-фотосъёмка', unit: 'час', time: 2, hint: 'около 2 ч: час съёмки и час обработки',
    market: {min: 2000, max: 3000, label: '2 000–3 000 ₽/ч в Воронеже', src: 'vika'},
    say: n => n + ' ' + pl(n, ['час', 'часа', 'часов']) + ' контент-фотосъёмки'},

  {id: 'target', noun: 'месяц', group: 'promo', monthly: true, title: 'Таргет ВК: настройка и ведение', unit: 'мес', time: 10, hint: '8–12 ч в месяц',
    market: {min: 11700, max: 26000, label: '11 700–26 000 ₽ в месяц', src: 'fl'}, show: p => p.platforms.includes('ВКонтакте'),
    say: () => 'таргетированная реклама ВКонтакте: настройка и ведение'},
  {id: 'promo', noun: 'месяц', group: 'promo', monthly: true, title: 'Продвижение: блогеры, конкурсы, коллабы', unit: 'мес', time: 4, hint: 'поставь свои часы',
    market: null, say: () => 'продвижение через блогеров, конкурсы и коллаборации'},
  {id: 'bot', noun: 'чат-бот', group: 'promo', once: true, title: 'Чат-бот / автоворонка', unit: 'шт', time: 4.5, hint: '3–6 ч',
    market: {min: 3500, max: 9100, label: 'простой бот 3 500–9 100 ₽', src: 'senler'},
    show: p => p.platforms.includes('ВКонтакте') || p.platforms.includes('Telegram'), say: () => 'чат-бот или автоворонка'},

  {id: 'moder', noun: 'месяц', group: 'manage', monthly: true, title: 'Модерация и обработка заявок', unit: 'мес', time: 9, hint: '8–10 ч в месяц',
    market: null, say: () => 'модерация комментариев и обработка заявок'},
  {id: 'report', noun: 'месяц', group: 'manage', monthly: true, title: 'Аналитика, отчёт и созвоны', unit: 'мес', time: 5, hint: '4–6 ч в месяц',
    market: null, say: () => 'отчёт с аналитикой и созвоны'},
  {id: 'custom', noun: 'единицу', group: 'manage', title: 'Своя услуга', unit: 'шт', time: '', hint: 'впиши своё', market: null,
    say: (n, l) => (l.name || 'своя услуга') + (n > 1 ? ' × ' + n : '')},
];

export const byId = Object.fromEntries(catalog.map(s => [s.id, s]));

export function pl(n, f) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return f[2];
  if (b === 1) return f[0];
  if (b > 1 && b < 5) return f[1];
  return f[2];
}
function hasAny(p, list) { return !p.platforms.length || p.platforms.some(x => list.includes(x)); }
