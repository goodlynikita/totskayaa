export const taskGroups = [
  { title: 'Стратегия и план', items: ['Аудит соцсетей', 'Анализ аудитории и конкурентов', 'Стратегия', 'Контент-план'] },
  { title: 'Контент и публикации', items: ['Тексты', 'Дизайн', 'Съёмка', 'Монтаж видео', 'Сторис', 'Публикации'] },
  { title: 'Ведение и результат', items: ['Ответы и модерация', 'Работа с блогерами', 'Ведение рекламы', 'Аналитика и отчёт', 'Созвоны и правки'] },
];

export const tasks = taskGroups.flatMap(group => group.items);

export const hourlyBenchmark = {
  low: 1500,
  high: 2850,
  count: 11,
  url: 'https://workspace.ru/smm/',
};

export const lesson = {
  title: 'Почему одному SMM платят 30 тысяч, а другому 100',
  botUrl: null as string | null,
};
