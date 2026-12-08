import { useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, Check, ChevronDown, ClipboardCopy, Plus } from 'lucide-react';
import '@fontsource-variable/manrope';
import './style.css';
import './calculator.css';
import { hourlyBenchmark, lesson, taskGroups, tasks } from './calculator-data';

const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const rubles = (value: number) => format.format(Math.round(value)) + ' ₽';
const rateLabel = (value: number) => rubles(value) + '/ч';

type Project = { id: number; price: string; hours: string; tasks: Task[] };
type Task = (typeof tasks)[number];
type Client = 'new' | 'existing';

function readAmount(value: string, decimals = 0) {
  const normalized = value.trim().replace(/[\u00a0\u202f ]/g, '').replace(',', '.');
  if (!(decimals ? /^\d{1,7}(?:\.\d{1,2})?$/ : /^\d{1,7}$/).test(normalized)) return null;
  return Number(normalized);
}

function AmountField({ id, label, value, update, placeholder, decimal = false, error, optional = false, hideLabel = false }: {
  id: string; label: string; value: string; update: (value: string) => void;
  placeholder?: string; decimal?: boolean; error?: string; optional?: boolean; hideLabel?: boolean;
}) {
  return <div className="calc-amount">
    <label htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>{label}</label>
    <input id={id} type="text" inputMode={decimal ? 'decimal' : 'numeric'} maxLength={13}
      required={!optional} value={value} placeholder={placeholder} aria-invalid={!!error || undefined}
      aria-describedby={error ? id + '-error' : undefined} onChange={event => update(event.target.value)} />
    {error && <p className="calc-error" id={id + '-error'}>{error}</p>}
  </div>;
}

type TargetInputs = {
  income: string; workHours: string; reservedHours: string; planned: string;
  expenses: string; projectCost: string; tax: string;
};
type PriceTarget = { income: number; hours: number; fixed: number; variable: number; tax: number; planned: number };
type PackagePrice = { price: number; minimum: number; count: number; capacity: number; net: number; freeHours: number };

function readTarget(input: TargetInputs): PriceTarget | { error: string } {
  const income = readAmount(input.income);
  const work = readAmount(input.workHours, 2);
  const reserved = readAmount(input.reservedHours.trim() || '0', 2);
  const fixed = readAmount(input.expenses.trim() || '0');
  const variable = readAmount(input.projectCost.trim() || '0');
  const tax = readAmount(input.tax.trim() || '0', 2);
  const planned = readAmount(input.planned.trim() || '0');

  if (income === null || income <= 0 || work === null || work <= 0 || work > 744) {
    return { error: 'Введи желаемый доход и рабочие часы за месяц' };
  }
  if (reserved === null || reserved >= work) {
    return { error: 'Часов без клиентов должно быть меньше, чем всех рабочих часов' };
  }
  if (fixed === null || variable === null || tax === null || tax >= 100 || planned === null) {
    return { error: 'Проверь расходы, число проектов и налог. Налог с комиссиями должен быть меньше 100%' };
  }
  return { income, hours: work - reserved, fixed, variable, tax, planned };
}

function calculatePackage(target: PriceTarget, packageHours: number): PackagePrice | { error: string } {
  const capacity = Math.floor((target.hours + 1e-9) / packageHours);
  if (capacity < 1) return { error: 'Такой пакет не помещается в график. Сократи часы на задачи или измени рабочее время' } as const;
  if (target.planned > capacity) return { error: `В график помещается проектов: ${capacity}. Сократи план или объём пакета` } as const;

  const count = target.planned || capacity;
  const exact = ((target.income + target.fixed) / count + target.variable) / (1 - target.tax / 100);
  const price = Math.ceil(exact / 1000) * 1000;
  return {
    price, minimum: Math.ceil(exact), count, capacity,
    net: price * count * (1 - target.tax / 100) - target.fixed - target.variable * count,
    freeHours: Math.max(0, target.hours - packageHours * count),
  };
}

function ClientOffer({ price, scope, details, onDetailChange }: {
  price: number; scope: string; details: Record<Client, string>; onDetailChange: (client: Client, value: string) => void;
}) {
  const [client, setClient] = useState<Client>('new');
  const [copy, setCopy] = useState<{ message: string; ok: boolean } | null>(null);
  const quote = rubles(price).replace(/\s+/g, ' ');
  const terms = details[client].trim();
  const message = (client === 'new'
    ? [
        'Привет! На ближайший месяц предлагаю такой пакет: ' + scope,
        terms,
        `Такой пакет стоит ${quote} в месяц. Если подходит, давай сверим объём и сроки первого месяца`,
      ]
    : [
        'Привет! Хочу заранее обсудить условия на следующий месяц',
        terms,
        `Предлагаю пакет за ${quote} в месяц. В него входят ${scope}`,
        'Давай согласуем дату перехода. Если тебе комфортнее остаться в текущем бюджете, можем оставить самые важные задачи',
      ]).filter(Boolean).join('\n\n');
  const status = copy?.message === message ? copy : null;

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopy({ message, ok: true });
    } catch {
      setCopy({ message, ok: false });
    }
  }

  return <section className="calc-client-offer" aria-labelledby="offer-title">
    <h2 id="offer-title">Что написать клиенту</h2>
    <fieldset className="calc-client-switch">
      <legend className="sr-only">Кому пишешь</legend>
      {(['new', 'existing'] as const).map(option => <label key={option}>
        <input type="radio" name="client" checked={client === option} onChange={() => setClient(option)} />
        {option === 'new' ? 'Новому' : 'Действующему'}
      </label>)}
    </fieldset>
    <blockquote>{message}</blockquote>
    <details className="calc-disclosure calc-message">
      <summary>Добавить свою деталь <ChevronDown size={18} aria-hidden="true" /></summary>
      <div className="calc-amount calc-offer-details">
        <label htmlFor="offer-details">{client === 'new' ? 'Задача клиента или объём пакета' : 'Что изменилось или с какой даты новая цена'}</label>
        <textarea id="offer-details" rows={2} maxLength={600} value={details[client]}
          onChange={event => onDetailChange(client, event.target.value)}
          placeholder={client === 'new' ? 'Например, сделаем 8 постов и 4 ролика за месяц' : 'Например, со следующего месяца добавим короткие ролики'} />
      </div>
    </details>
    <button type="button" className="button button-cream" onClick={copyMessage}>
      {status?.ok ? <Check size={17} aria-hidden="true" /> : <ClipboardCopy size={17} aria-hidden="true" />}
      {status?.ok ? 'Сообщение скопировано' : 'Скопировать сообщение'}
    </button>
    {status && !status.ok && <p role="status">Выдели и скопируй текст вручную</p>}
  </section>;
}

const quoteStages = ['Цель', 'Пакет', 'Цена'] as const;

function QuotePage() {
  const [start] = useState(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const base = fragment.get('rate');
    const rate = base !== null && /^\d+(?:\.\d{1,2})?$/.test(base) ? Number(base) : null;
    const indexes = new Set((fragment.get('tasks') ?? '').split('.').filter(value => /^\d+$/.test(value)).map(Number));
    const taskHours = Object.fromEntries(tasks.flatMap((task, index) => indexes.has(index) ? [[task, '']] : []));
    return { rate: rate !== null && Number.isFinite(rate) ? rate : null, taskHours };
  });
  const [step, setStep] = useState(0);
  const [offerDetails, setOfferDetails] = useState({ new: '', existing: '' });
  const [taskHours, setTaskHours] = useState<Partial<Record<Task, string>>>(start.taskHours);
  const [inputs, setInputs] = useState<TargetInputs>({
    income: '', workHours: '', reservedHours: '', planned: '', expenses: '', projectCost: '', tax: '',
  });
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  const selected = tasks.flatMap(task => taskHours[task] === undefined ? [] : [{ task, hours: readAmount(taskHours[task], 2) }]);
  const missingHours = selected.some(({ hours }) => hours === null || hours <= 0 || hours > 744);
  const packageHours = selected.reduce((sum, item) => sum + (item.hours ?? 0), 0);
  const target = readTarget(inputs);
  const result = 'error' in target || missingHours || !selected.length ? null : calculatePackage(target, packageHours);
  const quote = result && 'price' in result ? result : null;

  function moveTo(next: number) {
    flushSync(() => { setStep(next); setError(''); });
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start' });
  }

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if ('error' in target) { setError(target.error); return; }
    if (step === 0) { moveTo(1); return; }
    if (!selected.length) { setError('Добавь хотя бы одну задачу'); return; }
    if (missingHours) { setError('Заполни часы у каждой отмеченной задачи'); return; }
    if (result && 'error' in result) { setError(result.error); return; }
    moveTo(2);
  }

  function setInput(field: keyof TargetInputs, value: string) {
    setInputs(previous => ({ ...previous, [field]: value }));
    setError('');
  }

  return <>
    <header className="calc-header"><nav className="shell calc-nav" aria-label="Навигация">
      <a className="brand" href="../../">Дорогой СММ</a><a href="../">Калькулятор часа</a>
    </nav></header>
    <main className="shell calc-main calc-quote-page">
      <ol className="calc-progress" aria-label="Шаги расчёта">
        {quoteStages.map((stage, index) => (
          <li key={stage} aria-current={index === step ? 'step' : undefined} className={index < step ? 'is-done' : undefined}>
            {index < step ? <button type="button" onClick={() => moveTo(index)}><Check size={16} aria-hidden="true" />{stage}</button> : <span>{index + 1}. {stage}</span>}
          </li>
        ))}
      </ol>
      <h1 tabIndex={-1} ref={heading}>{['На какой доход ты хочешь выйти?', 'Что входит в пакет?', 'Цена твоего пакета'][step]}</h1>

      {step < 2 && <form className="calc-wizard calc-target" onSubmit={advance} noValidate>
        {step === 0 ? <>
          <div className="calc-facts">
            <AmountField id="target-income" label="Желаемый доход на руки, ₽/мес." value={inputs.income} update={value => setInput('income', value)} placeholder="100 000" />
            <AmountField id="target-hours" label="Рабочих часов в месяц" value={inputs.workHours} update={value => setInput('workHours', value)} placeholder="120" decimal />
          </div>
          <details className="calc-target-extras calc-disclosure">
            <summary>Время без клиентов и расходы <ChevronDown size={18} aria-hidden="true" /></summary>
            <div className="calc-facts">
              <AmountField id="target-nonclient" label="Часы на поиск клиентов и админку" value={inputs.reservedHours} update={value => setInput('reservedHours', value)} placeholder="0" decimal optional />
              <AmountField id="target-planned" label="Проектов в месяц" value={inputs.planned} update={value => setInput('planned', value)} placeholder="По доступным часам" optional />
              <AmountField id="target-expenses" label="Общие расходы в месяц, ₽" value={inputs.expenses} update={value => setInput('expenses', value)} placeholder="0" optional />
              <AmountField id="target-project-cost" label="Расходы на один проект, ₽" value={inputs.projectCost} update={value => setInput('projectCost', value)} placeholder="0" optional />
              <AmountField id="target-tax" label="Налог и комиссии, %" value={inputs.tax} update={value => setInput('tax', value)} placeholder="0" decimal optional />
            </div>
          </details>
        </> : <>
          <p className="calc-wizard-tip">Отметь только то, что будешь делать для клиента. У каждой задачи укажи часы на месяц</p>
          <div className="calc-task-groups">
            {taskGroups.map((group, i) => <details key={group.title} className="calc-disclosure calc-task-group"
              open={i === 0 || group.items.some(task => start.taskHours[task] !== undefined)}>
              <summary>{group.title} <ChevronDown size={18} aria-hidden="true" /></summary>
              <div className="calc-task-options">
                {group.items.map(task => {
                  const value = taskHours[task];
                  return <div className="calc-task" key={task}>
                    <label><input type="checkbox" checked={value !== undefined} onChange={event => {
                      const checked = event.target.checked;
                      setTaskHours(previous => ({ ...previous, [task]: checked ? '' : undefined }));
                      setError('');
                    }} />{task}</label>
                    {value !== undefined && (
                      <AmountField id={`task-hours-${tasks.indexOf(task)}`} label={`Часы на задачу «${task}»`}
                        value={value} update={next => { setTaskHours(previous => ({ ...previous, [task]: next })); setError(''); }}
                        placeholder="ч / мес." decimal hideLabel />
                    )}
                  </div>;
                })}
              </div>
            </details>)}
          </div>
          <p className="calc-package-total" aria-live="polite">
            <strong>{format.format(packageHours)} ч на пакет в месяц</strong>
            {missingHours && <span>Проверь часы у отмеченных задач</span>}
          </p>
        </>}
        {error && <p role="alert" className="calc-target-note">{error}</p>}
        <button className="button button-cream" type="submit">
          {step === 0 ? 'Дальше к пакету' : 'Показать цену'} <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>}

      {step === 2 && quote && 'hours' in target && <>
        <section className="calc-result calc-quote-price" aria-label="Расчёт цены пакета">
          <p className="calc-hourly-rate">{rubles(quote.price)}</p>
          <p className="calc-result-note">за пакет в месяц · {format.format(packageHours)} ч работы</p>
          <dl className="calc-target-metrics">
            <div><dt>Проектов в расчёте</dt><dd>{quote.count}</dd></div>
            <div><dt>Доход на руки при такой загрузке</dt><dd>{rubles(quote.net)} в месяц</dd></div>
          </dl>
          {start.rate !== null && <p>По твоей текущей ставке тот же объём стоил бы {rubles(start.rate * packageHours)}</p>}
          <details className="calc-disclosure calc-method">
            <summary>Почему столько? <ChevronDown size={18} aria-hidden="true" /></summary>
            <p>Из {format.format(target.hours)} клиентских часов на пакет уходит {format.format(packageHours)}. В график помещается проектов: {quote.capacity}. Свободных часов: {format.format(quote.freeHours)}.</p>
            <p>Распределили желаемый доход и общие расходы по проектам, добавили затраты на пакет и учли налог. Нижняя граница {rubles(quote.minimum)}. Для предложения округлили её вверх до тысячи.</p>
          </details>
        </section>
        <ClientOffer price={quote.price} scope={selected.map(({ task }) => task.toLowerCase()).join(', ')} details={offerDetails}
          onDetailChange={(client, value) => setOfferDetails(previous => ({ ...previous, [client]: value }))} />
        {lesson.botUrl && <a className="text-link calc-lesson-link" href={lesson.botUrl}>{lesson.title} · урок в Telegram <ArrowRight size={18} aria-hidden="true" /></a>}
      </>}
    </main>
  </>;
}

function CalculatorPage() {
  const nextId = useRef(2);
  const [projects, setProjects] = useState<Project[]>([{ id: 1, price: '', hours: '', tasks: [] }]);
  const [submitted, setSubmitted] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const result = useRef<HTMLElement>(null);

  const values = projects.map(project => ({
    id: project.id, price: readAmount(project.price), hours: readAmount(project.hours, 2),
  }));
  const ready = values.every(({ price, hours }) => price !== null && hours !== null && hours > 0 && hours <= 744);
  const totalPrice = values.reduce((sum, project) => sum + (project.price ?? 0), 0);
  const totalHours = values.reduce((sum, project) => sum + (project.hours ?? 0), 0);
  const rate = totalHours > 0 ? totalPrice / totalHours : 0;
  const estimate = submitted && ready;
  const benchmarkText = rate < hourlyBenchmark.low ? 'Твой час стоит меньше этого ориентира'
    : rate > hourlyBenchmark.high ? 'Твой час стоит больше этого ориентира' : 'Твоя ставка близка к ценам из каталога';
  const currentTasks = new Set(projects.flatMap(project => project.tasks));
  const quoteParams = new URLSearchParams({ rate: rate.toFixed(2) });
  if (currentTasks.size) quoteParams.set('tasks', tasks.flatMap((task, index) => currentTasks.has(task) ? [index] : []).join('.'));
  const quoteUrl = './quote/#' + quoteParams;

  function resetResult() {
    setSubmitted(false);
  }

  function updateProject(id: number, field: 'price' | 'hours', value: string) {
    setProjects(previous => previous.map(project => project.id === id ? { ...project, [field]: value } : project));
    resetResult();
  }

  function addProject() {
    const id = nextId.current++;
    flushSync(() => {
      setProjects(previous => [...previous, { id, price: '', hours: '', tasks: [] }]);
      setShowErrors(false);
      resetResult();
    });
    document.getElementById('project-price-' + id)?.focus();
  }

  function showEstimate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) {
      setShowErrors(true);
      const invalid = values.find(({ price, hours }) => price === null || hours === null || hours <= 0 || hours > 744);
      if (invalid) document.getElementById((invalid.price === null ? 'project-price-' : 'project-hours-') + invalid.id)?.focus();
      return;
    }
    flushSync(() => {
      setShowErrors(false);
      setSubmitted(true);
    });
    result.current?.focus({ preventScroll: true });
    result.current?.scrollIntoView({ block: 'start' });
  }

  return (
    <>
      <a className="skip-link" href="#calculator">К калькулятору</a>
      <header className="calc-header">
        <nav className="shell calc-nav" aria-label="Навигация">
          <a className="brand" href="../">Дорогой СММ</a>
          {estimate && <a href={quoteUrl} target="_blank" rel="noopener noreferrer">Новый чек ↗</a>}
        </nav>
      </header>
      <main className="shell calc-main">
        <div className="calc-hero">
          <h1 className="display-heading">Сколько стоит твой час?</h1>
          <p>Введи оплату и часы по каждому проекту за один и тот же месяц.</p>
        </div>

        <form id="calculator" className="calc-form" onSubmit={showEstimate} noValidate>
          <div className="calc-projects">
            {projects.map(({ id, price, hours, tasks: projectTasks }, index) => {
              const parsed = values[index];
              return <fieldset className="calc-project" key={id}>
                <legend>Проект {index + 1}</legend>
                <div className="calc-facts">
                  <AmountField id={'project-price-' + id} label="Оплата, ₽" value={price} placeholder="30 000"
                    update={value => updateProject(id, 'price', value)}
                    error={showErrors && parsed.price === null ? 'Укажи оплату от 0 ₽.' : undefined} />
                  <AmountField id={'project-hours-' + id} label="Часы работы" value={hours} placeholder="60"
                    update={value => updateProject(id, 'hours', value)} decimal
                    error={showErrors && (parsed.hours === null || parsed.hours <= 0 || parsed.hours > 744) ? 'Укажи от 0,01 до 744 ч.' : undefined} />
                </div>
                <details className="calc-current-tasks">
                  <summary>{projectTasks.length ? `Задачи на проекте · ${projectTasks.length}` : 'Задачи на проекте (необязательно)'}</summary>
                  <p>Перенесём их как черновик нового пакета</p>
                  <div className="calc-current-options">
                    {tasks.map(task => <label key={task}><input type="checkbox" checked={projectTasks.includes(task)} onChange={event => {
                      const checked = event.target.checked;
                      setProjects(previous => previous.map(project => project.id === id ? {
                        ...project, tasks: checked ? [...project.tasks, task] : project.tasks.filter(item => item !== task),
                      } : project));
                    }} />{task}</label>)}
                  </div>
                </details>
                {projects.length > 1 && <button className="calc-remove" aria-label={`Убрать проект ${index + 1}`} type="button" onClick={() => {
                  setProjects(previous => previous.filter(project => project.id !== id));
                  resetResult();
                }}>Убрать проект</button>}
              </fieldset>;
            })}
          </div>
          <button type="button" className="calc-add" onClick={addProject}><Plus size={18} aria-hidden="true" /> Добавить проект</button>
          <p className="calc-hours-tip">Включи в часы переписку, созвоны и правки.</p>
          <button type="submit" className="button calc-submit">Посчитать мой час <ArrowDown size={18} aria-hidden="true" /></button>
        </form>

        {estimate && <>
          <section id="estimate" className="calc-result" aria-labelledby="estimate-heading" ref={result} tabIndex={-1}>
            <h2 id="estimate-heading">Сколько ты получаешь за час</h2>
            <p className="calc-hourly-rate">{rateLabel(rate)}</p>
            <p className="calc-result-note">{rubles(totalPrice)} за {format.format(totalHours)} ч работы. До налогов и расходов</p>
            <div className="calc-comparison">
              <p>В каталоге за час СММ чаще просят {rubles(hourlyBenchmark.low)}–{rubles(hourlyBenchmark.high)}. В этих предложениях есть и цены агентств.</p>
              <strong>{benchmarkText}</strong>
            </div>
            {values.length > 1 && <ul className="calc-project-breakdown" aria-label="Ставки по проектам">
              {values.map((project, index) => <li key={project.id}><span>Проект {index + 1}</span><strong>{rateLabel((project.price ?? 0) / (project.hours ?? 1))}</strong></li>)}
            </ul>}
            <a className="button button-cream calc-result-action" href={quoteUrl} target="_blank" rel="noopener noreferrer">Рассчитать новый чек <ArrowRight size={18} aria-hidden="true" /></a>
            <p className="calc-new-tab">Откроется в новой вкладке</p>
            <details id="method" className="calc-disclosure calc-method">
              <summary>Как считаем и с чем сравниваем <ChevronDown size={18} aria-hidden="true" /></summary>
              <p>Складываем оплату по всем проектам и делим на общее число часов. Для отдельного проекта делим его оплату на его часы.</p>
              <p>Взяли {hourlyBenchmark.count} открытых ставок из каталога Workspace за декабрь 2026 года. Для ориентира показали середину этого списка.</p>
              <p><a href={hourlyBenchmark.url} target="_blank" rel="noreferrer">Каталог SMM-подрядчиков Workspace</a></p>
            </details>
          </section>

        </>}
      </main>
      <footer className="shell calc-footer"><a href="../">Дорогой СММ</a><a href="#calculator">К расчёту</a></footer>
    </>
  );
}

const quoteRoot = document.getElementById('quote-root');
if (quoteRoot) createRoot(quoteRoot).render(<QuotePage />);
else createRoot(document.getElementById('root')!).render(<CalculatorPage />);
