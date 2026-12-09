export type Calculation = { pay: string; hours: string };
export type ProjectQuote = { hours: string; price: string | null };

export const exampleCalculation: Calculation = { pay: '30 000', hours: '60' };
export const exampleQuote: ProjectQuote = { hours: '20', price: '12 000' };
export const amountFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
export const hourlyFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

const calculationKey = 'dorogoy-smm:calculator:v2';
const previousKey = 'dorogoy-smm:calculator:v1';
const quoteKey = 'dorogoy-smm:calculator:project:v1';
const emptyCalculation: Calculation = { pay: '', hours: '' };

export function readAmount(value: string, kind: keyof Calculation) {
  const normalized = value.trim().replace(/[\u00a0\u202f ]/g, '').replace(',', '.');
  const pattern = kind === 'pay' ? /^\d{1,12}$/ : /^\d{1,6}(?:\.\d{1,2})?$/;
  return pattern.test(normalized) ? Number(normalized) : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readCalculation(pay: unknown, hours: unknown): Calculation {
  return {
    pay: typeof pay === 'string' ? pay.slice(0, 20) : '',
    hours: typeof hours === 'string' ? hours.slice(0, 14) : '',
  };
}

export function loadCalculation(): Calculation {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(calculationKey) ?? 'null');
    if (isRecord(saved)) return readCalculation(saved.pay, saved.hours);

    const previous: unknown = JSON.parse(localStorage.getItem(previousKey) ?? 'null');
    if (!isRecord(previous) || !Array.isArray(previous.projects)) return emptyCalculation;
    const projects = previous.projects.filter(isRecord)
      .map(project => readCalculation(project.price, project.hours))
      .filter(project => project.pay.trim() || project.hours.trim());
    const totals = projects.reduce(({ pay, hours }, project) => {
      const income = readAmount(project.pay, 'pay');
      const time = readAmount(project.hours, 'hours');
      if (income === null || time === null || time <= 0) return { pay, hours };
      return { pay: pay + income, hours: hours + time };
    }, { pay: 0, hours: 0 });
    return projects.length > 1 && totals.hours > 0
      ? { pay: amountFormat.format(totals.pay), hours: amountFormat.format(totals.hours) }
      : projects[0] ?? emptyCalculation;
  } catch {
    return emptyCalculation;
  }
}

export function saveCalculation(calculation: Calculation) {
  try {
    localStorage.setItem(calculationKey, JSON.stringify(calculation));
  } catch {
    // The calculator still works when browser storage is unavailable.
  }
}

export function loadQuote(): ProjectQuote {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(quoteKey) ?? 'null');
    if (isRecord(saved)) {
      const values = readCalculation(saved.price, saved.hours);
      return { hours: values.hours, price: typeof saved.price === 'string' ? values.pay : null };
    }
  } catch {
    // The calculator can start without a stored project.
  }
  return { hours: '', price: null };
}

export function saveQuote(quote: ProjectQuote) {
  try {
    localStorage.setItem(quoteKey, JSON.stringify(quote));
  } catch {
    // The calculator still works when browser storage is unavailable.
  }
}
