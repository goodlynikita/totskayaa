import { tasks } from './calculator-data';

export type Task = (typeof tasks)[number];
export type Project = { id: number; price: string; hours: string; tasks: Task[] };
export type Client = 'call' | 'new' | 'existing';
type MessageDraft = { text: string; template: string; format?: 2 };

const emptyTarget = {
  income: '', workHours: '', reservedHours: '', planned: '', expenses: '', projectCost: '', tax: '',
};
export type TargetInputs = typeof emptyTarget;
type PriceTarget = { income: number; hours: number; fixed: number; variable: number; tax: number; planned: number };
type PackagePrice = { minimum: number; current: number; suggested: number; count: number };
export type QuoteDraft = {
  step: 0 | 1 | 2;
  inputs: TargetInputs;
  tasks: Task[] | null;
  hours: string;
  volume: string;
  goal: string;
  metric: string;
  price: string | null;
  client: Client;
  messages: Partial<Record<Client, MessageDraft>>;
};

export type CalculatorDraft = {
  projects: Project[];
  submitted: boolean;
  view: 'rate' | 'quote';
  quote: QuoteDraft;
};

const draftKey = 'dorogoy-smm:calculator:v1';

export function emptyProject(id: number): Project {
  return { id, price: '', hours: '', tasks: [] };
}

function newDraft(): CalculatorDraft {
  return {
    projects: [emptyProject(1)], submitted: false, view: 'rate',
    quote: { step: 0, inputs: emptyTarget, tasks: null, hours: '', volume: '', goal: '', metric: '', price: null, client: 'call', messages: {} },
  };
}

export function exampleDraft(): CalculatorDraft {
  const draft = newDraft();
  draft.projects = [{ id: 1, price: '30 000', hours: '60', tasks: ['Контент-план', 'Тексты', 'Сторис', 'Публикации'] }];
  draft.submitted = true;
  draft.quote.inputs = { ...emptyTarget, income: '100 000', workHours: '100' };
  draft.quote.hours = '40';
  draft.quote.volume = '8 постов и 12 сторис в месяц';
  draft.quote.goal = 'Регулярно знакомить аудиторию с услугами';
  draft.quote.metric = 'Обращения в личку из соцсетей';
  return draft;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readText(value: unknown, limit = 18) {
  return typeof value === 'string' ? value.slice(0, limit) : '';
}

function readTasks(value: unknown): Task[] {
  return Array.isArray(value) ? tasks.filter(task => value.includes(task)) : [];
}

export function loadDraft(): CalculatorDraft {
  const fallback = newDraft();
  try {
    const data: unknown = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
    if (!isRecord(data)) return fallback;

    const projects = Array.isArray(data.projects) ? data.projects.filter(isRecord).map((project, index) => ({
      id: index + 1, price: readText(project.price), hours: readText(project.hours), tasks: readTasks(project.tasks),
    })) : [];
    fallback.projects = projects.length ? projects : fallback.projects;
    fallback.submitted = data.submitted === true && projects.length > 0;
    fallback.view = data.view === 'quote' ? 'quote' : 'rate';
    if (!isRecord(data.quote)) return fallback;

    const quote = data.quote;
    const inputs = isRecord(quote.inputs) ? quote.inputs : {};
    for (const field of Object.keys(emptyTarget) as (keyof TargetInputs)[]) {
      fallback.quote.inputs = { ...fallback.quote.inputs, [field]: readText(inputs[field]) };
    }
    fallback.quote.step = quote.step === 1 || quote.step === 2 ? quote.step : 0;
    fallback.quote.tasks = Array.isArray(quote.tasks) ? readTasks(quote.tasks) : null;
    fallback.quote.hours = readText(quote.hours);
    fallback.quote.volume = readText(quote.volume, 180);
    fallback.quote.goal = readText(quote.goal, 180);
    fallback.quote.metric = readText(quote.metric, 180);
    fallback.quote.price = typeof quote.price === 'string' ? readText(quote.price) : null;
    fallback.quote.client = quote.client === 'new' || quote.client === 'existing' ? quote.client : 'call';
    if (isRecord(quote.messages)) {
      for (const client of ['call', 'new', 'existing'] as const) {
        const message = quote.messages[client];
        if (isRecord(message) && typeof message.text === 'string' && typeof message.template === 'string') {
          fallback.quote.messages[client] = {
            text: readText(message.text, 2400), template: readText(message.template, 2400),
            format: message.format === 2 ? 2 : undefined,
          };
        }
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveDraft(draft: CalculatorDraft) {
  try {
    localStorage.setItem(draftKey, JSON.stringify(draft));
  } catch {
    // The calculator can still be used when storage is unavailable.
  }
}

export function readAmount(value: string, decimals = 0, digits = 7) {
  const normalized = value.trim().replace(/[\u00a0\u202f ]/g, '').replace(',', '.');
  const whole = new RegExp(`^\\d{1,${digits}}${decimals ? '(?:\\.\\d{1,2})?' : ''}$`);
  return whole.test(normalized) ? Number(normalized) : null;
}

export function readTarget(input: TargetInputs): PriceTarget | { error: string; field: keyof TargetInputs } {
  const income = readAmount(input.income);
  const work = readAmount(input.workHours, 2);
  const reserved = readAmount(input.reservedHours.trim() || '0', 2);
  const fixed = readAmount(input.expenses.trim() || '0');
  const variable = readAmount(input.projectCost.trim() || '0');
  const tax = readAmount(input.tax.trim() || '0', 2);
  const planned = readAmount(input.planned.trim() || '0');

  if (income === null || income <= 0) {
    return { field: 'income', error: 'Укажи желаемый доход больше 0 ₽' };
  }
  if (work === null || work <= 0 || work > 744) {
    return { field: 'workHours', error: 'Укажи от 0,01 до 744 рабочих часов' };
  }
  if (reserved === null || reserved >= work) {
    return { field: 'reservedHours', error: 'Часов без клиентов должно быть меньше, чем рабочих часов' };
  }
  if (fixed === null) return { field: 'expenses', error: 'Введи расходы в рублях' };
  if (variable === null) return { field: 'projectCost', error: 'Введи расходы в рублях' };
  if (tax === null || tax >= 100) return { field: 'tax', error: 'Укажи процент от 0 до 99,99' };
  if (planned === null) return { field: 'planned', error: 'Введи целое число проектов' };
  return { income, hours: work - reserved, fixed, variable, tax, planned };
}

export function calculatePackage(target: PriceTarget, packageHours: number, currentRate: number): PackagePrice | { error: string } {
  const capacity = Math.floor((target.hours + 1e-9) / packageHours);
  if (capacity < 1) return { error: 'Пакет не помещается в график. Сократи объём или выдели больше часов' };
  if (target.planned > capacity) return { error: `Проектов в твоём графике максимум ${capacity}. Сократи число проектов или объём пакета` };

  const count = target.planned || capacity;
  const collected = 10000 - Math.round(target.tax * 100);
  const minimum = Math.ceil((target.income + target.fixed + target.variable * count) * 10000 / (count * collected));
  const current = Math.round(currentRate * packageHours);
  const suggested = current >= minimum ? current : Math.ceil(minimum / 1000) * 1000;
  return { minimum, current, suggested, count };
}

export function estimateNet(target: PriceTarget, price: number, count: number) {
  return (price * (1 - target.tax / 100) - target.variable) * count - target.fixed;
}
