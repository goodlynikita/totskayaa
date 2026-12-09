import { taskGroups } from './calculator-data';
import type { Task } from './calculator-model';

const list = new Intl.ListFormat('ru', { type: 'conjunction' });
const clean = (phrase: string) => phrase.trim().replace(/[.!?]+$/, '');
const scopeText = (scope: Task[]) => list.format(scope.map(task => task.toLowerCase()));

type OfferDetails = { amount: string; selected: Task[]; goal: string; volume: string; metric: string };
type ProposalSection = { title: string; text?: string; items?: string[] };

export function buildSalesOffer({ amount, selected, goal, volume, metric }: OfferDetails) {
  const scope = scopeText(selected);
  const planning = taskGroups[0].items.filter(task => selected.includes(task));
  const content = taskGroups[1].items.filter(task => selected.includes(task));
  const delivery = taskGroups[2].items.filter(task => selected.includes(task));
  const scopeSummary = selected.length > 2 ? scopeText(selected.slice(0, 2)) + ' и остальные согласованные задачи' : scope;
  const concreteWork = clean(volume) || scopeSummary;
  const plan = [
    'На старте согласуем задачу, исходные показатели и материалы',
    planning.length ? 'На этапе подготовки в плане ' + scopeText(planning) : '',
    content.length ? 'После согласования плана приступаю к контенту. В плане ' + scopeText(content) : '',
    delivery.length ? 'В течение месяца выполняю задачи по ведению. В плане ' + scopeText(delivery) : '',
    metric ? 'На сверке посмотрим на согласованный показатель и решим, что усилить в следующем месяце' : '',
  ].filter(Boolean);

  const proposal: ProposalSection[] = [
    ...(goal ? [{ title: 'Задача на первый месяц', text: goal }] : []),
    ...(selected.length ? [{ title: 'Что входит в пакет', items: selected }] : []),
    ...(volume ? [{ title: 'Объём работ', text: volume }] : []),
    { title: 'Как начнём работу', items: plan },
    ...(metric ? [{ title: 'Что измеряем', text: metric }] : []),
    { title: 'Условия', text: 'Пакет рассчитан на месяц. Дополнительные работы согласуем отдельно' },
    { title: 'Следующий шаг', text: 'Подтвердим состав пакета и дату старта. Перед началом сверим, какие материалы и доступы нужны' },
  ];

  const newScope = [goal && 'Цель на месяц\n' + goal, scope && 'Что беру на себя\n' + scope, volume && 'Объём\n' + volume,
    metric && 'На сверке посмотрим на показатель\n' + metric].filter(Boolean);
  const messages = {
    call: 'Ведение стоит ' + amount + ' в месяц. ' +
      (concreteWork ? 'В пакете ' + concreteWork + '. ' : '') +
      'Что для вас важнее в первый месяц?',
    new: ['Здравствуйте! Предлагаю сверить, что соцсети должны дать бизнесу в ближайший месяц.',
      ...newScope, 'Стоимость ' + amount + ' в месяц',
      'Если задача актуальна, давайте на 15 минут созвонимся. Покажу, с чего предлагаю начать, и сверим объём'].join('\n\n'),
    existing: ['Привет! Давай сверим, что сработало за прошлый месяц, и договоримся, что оставим в работе дальше.',
      ...newScope, 'За этот объём предлагаю ' + amount + ' в месяц.',
      'Если бюджет остаётся прежним, выберем приоритетные задачи и пересчитаем пакет. Когда удобно это обсудить?'].join('\n\n'),
  };
  return { messages, proposal };
}

export const salesQuestions = [
  {
    id: 'start', label: 'С чего начать?', prompt: 'С чего предлагаете начать?',
    response: 'Давайте сначала поймём, где сейчас теряются люди. Куда человек идёт после поста или Reels? Он обычно пишет, переходит по ссылке или просто смотрит? Когда это выясним, предложу один конкретный шаг на первый месяц.',
  },
  {
    id: 'budget', label: 'Дорого', prompt: 'Для нас это сейчас дорого',
    response: 'Что именно не сходится: общий бюджет или пока непонятно, за что платите? Если дело в бюджете, выберем задачи, которые важнее всего для вашей цели. Из них соберу меньший пакет и отдельно посчитаю его.',
  },
  {
    id: 'proof', label: 'Кейсы', prompt: 'А есть кейсы в нашей нише?',
    response: 'Что для вас важнее увидеть в кейсе: как был устроен процесс или какие цифры удалось изменить? Подберу пример по этой задаче. Расскажу, какая была исходная ситуация, что сделали и какой результат удалось измерить.',
  },
  {
    id: 'later', label: 'Подумаю', prompt: 'Спасибо, мне нужно подумать',
    response: 'Конечно. Какой вопрос пока остался открытым: состав работ, сроки или бюджет? Могу коротко ответить здесь. Если удобно, договоримся, когда вернуться к решению.',
  },
] as const;
