import { useRef, useState, type FormEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, Check, ClipboardCopy, Plus } from 'lucide-react';
import '@fontsource-variable/manrope';
import '@fontsource/prata/latin-400.css';
import '@fontsource/prata/cyrillic-400.css';
import './style.css';
import './calculator.css';
import { hourlyBenchmark, lesson, tasks } from './calculator-data';

const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const rubles = (value: number) => format.format(Math.round(value)) + ' ₽';
const rateLabel = (value: number) => rubles(value) + '/ч';

type Project = { id: number; price: string; hours: string; tasks: Task[] };
type Task = (typeof tasks)[number];
type Client = 'new' | 'existing';

const commonTasks = ['Контент-план', 'Тексты', 'Дизайн', 'Съёмка', 'Монтаж видео', 'Публикации', 'Аналитика и отчёт'];

function readAmount(value: string, decimals = 0) {
  const normalized = value.trim().replace(/[\u00a0\u202f ]/g, '').replace(',', '.');
  if (!(decimals ? /^\d{1,7}(?:\.\d{1,2})?$/ : /^\d{1,7}$/).test(normalized)) return null;
  return Number(normalized);
}

function AmountField({ id, label, value, update, placeholder, decimal = false, error, hint, unit, optional = false }: {
  id: string; label: string; value: string; update: (value: string) => void;
  placeholder?: string; decimal?: boolean; error?: string; hint?: string; unit?: string; optional?: boolean;
}) {
  const description = [hint && id + '-hint', error && id + '-error'].filter(Boolean).join(' ');
  return <div className="calc-amount">
    <label htmlFor={id}>{label}</label>
    <div className="calc-input-wrap">
      <input id={id} type="text" inputMode={decimal ? 'decimal' : 'numeric'} maxLength={13}
        required={!optional} value={value} placeholder={placeholder} aria-label={unit === '₽' ? label + ', в рублях' : undefined} aria-invalid={!!error || undefined}
        aria-describedby={description || undefined} onChange={event => update(event.target.value)} />
      {unit && <span className="calc-input-unit" aria-hidden="true">{unit}</span>}
    </div>
    {hint && <p className="calc-field-hint" id={id + '-hint'}>{hint}</p>}
    {error && <p className="calc-error" id={id + '-error'}>{error}</p>}
  </div>;
}

type TargetInputs = {
  income: string; workHours: string; reservedHours: string; planned: string;
  expenses: string; projectCost: string; tax: string;
};
type PriceTarget = { income: number; hours: number; fixed: number; variable: number; tax: number; planned: number };
type PackagePrice = { price: number; minimum: number; count: number; net: number };

function readTarget(input: TargetInputs): PriceTarget | { error: string } {
  const income = readAmount(input.income);
  const work = readAmount(input.workHours, 2);
  const reserved = readAmount(input.reservedHours.trim() || '0', 2);
  const fixed = readAmount(input.expenses.trim() || '0');
  const variable = readAmount(input.projectCost.trim() || '0');
  const tax = readAmount(input.tax.trim() || '0', 2);
  const planned = readAmount(input.planned.trim() || '0');

  if (income === null || income <= 0 || work === null || work <= 0 || work > 744) {
    return { error: 'Укажи доход больше нуля и от 0,01 до 744 рабочих часов' };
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
  if (capacity < 1) return { error: 'Такой пакет не помещается в график. Сократи объём пакета или измени рабочее время' } as const;
  if (target.planned > capacity) return { error: `В график помещается максимум ${capacity}. Сократи число проектов или объём пакета` } as const;

  const count = target.planned || capacity;
  const exact = ((target.income + target.fixed) / count + target.variable) / (1 - target.tax / 100);
  const price = Math.ceil(exact / 1000) * 1000;
  return {
    price, minimum: Math.ceil(exact), count,
    net: price * count * (1 - target.tax / 100) - target.fixed - target.variable * count,
  };
}

function ClientOffer({ price, scope, drafts, updateDraft }: {
  price: number; scope: string; drafts: Partial<Record<Client, string>>; updateDraft: (client: Client, value: string) => void;
}) {
  const [client, setClient] = useState<Client>('new');
  const [copy, setCopy] = useState<{ message: string; ok: boolean } | null>(null);
  const quote = rubles(price).replace(/\s+/g, ' ');
  const messages = {
    new: `Привет! Предлагаю ведение соцсетей за ${quote} в месяц

В пакет входят ${scope}

Если подходит, давай согласуем объём и дату старта`,
    existing: `Привет! Хочу обсудить оплату на следующий месяц

Ведение будет стоить ${quote} в месяц. В пакет входят ${scope}

Если удобнее сохранить текущий бюджет, давай оставим самые важные задачи`,
  };
  const message = drafts[client] ?? messages[client];
  const status = copy?.message === message ? copy : null;

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message.trim());
      setCopy({ message, ok: true });
    } catch {
      setCopy({ message, ok: false });
    }
  }

  return <section className="calc-client-offer" aria-labelledby="offer-title">
    <header className="calc-offer-header">
      <h2 id="offer-title">Сообщение клиенту</h2>
      <fieldset className="calc-client-switch">
        <legend className="sr-only">Кому пишешь</legend>
        {(['new', 'existing'] as const).map(option => <label key={option}>
          <input type="radio" name="client" checked={client === option} onChange={() => setClient(option)} />
          <span>{option === 'new' ? 'Новому' : 'Действующему'}</span>
        </label>)}
      </fieldset>
    </header>
    <label className="sr-only" htmlFor="offer-message">Текст сообщения</label>
    <textarea id="offer-message" className="calc-offer-text" rows={8} maxLength={2400} value={message}
      onChange={event => updateDraft(client, event.target.value)} />
    <button type="button" className="button calc-accent-button" onClick={copyMessage} disabled={!message.trim()}>
      {status?.ok ? <Check size={17} aria-hidden="true" /> : <ClipboardCopy size={17} aria-hidden="true" />}
      {status?.ok ? 'Сообщение скопировано' : 'Скопировать сообщение'}
    </button>
    {status && !status.ok && <p role="status">Можно выделить и скопировать текст вручную</p>}
  </section>;
}

const quoteStages = ['Цель', 'Пакет', 'Цена'] as const;

function QuoteSteps({ rate, projectTasks, heading }: {
  rate: number; projectTasks: Task[]; heading: RefObject<HTMLHeadingElement | null>;
}) {
  const [step, setStep] = useState(0);
  const [offerDraft, setOfferDraft] = useState<{ key: string; messages: Partial<Record<Client, string>> }>({ key: '', messages: {} });
  const [editedTasks, setEditedTasks] = useState<Task[] | null>(null);
  const [packageTime, setPackageTime] = useState('');
  const [inputs, setInputs] = useState<TargetInputs>({
    income: '', workHours: '', reservedHours: '', planned: '', expenses: '', projectCost: '', tax: '',
  });
  const [error, setError] = useState('');
  const selected = editedTasks ?? projectTasks;
  const scope = tasks.filter(task => selected.includes(task)).map(task => task.toLowerCase()).join(', ');
  const packageHours = readAmount(packageTime, 2) ?? 0;
  const target = readTarget(inputs);
  const result = 'error' in target || packageHours <= 0 || !selected.length ? null : calculatePackage(target, packageHours);
  const quote = result && 'price' in result ? result : null;
  const offerKey = quote ? quote.price + '|' + scope : '';
  const drafts = offerDraft.key === offerKey ? offerDraft.messages : {};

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
    if (packageHours <= 0 || packageHours > 744) { setError('Укажи общее время на пакет от 0,01 до 744 ч'); return; }
    if (result && 'error' in result) { setError(result.error); return; }
    moveTo(2);
  }

  function setInput(field: keyof TargetInputs, value: string) {
    setInputs(previous => ({ ...previous, [field]: value }));
    setError('');
  }

  return <>
    <ol className="calc-progress" aria-label="Шаги расчёта">
      {quoteStages.map((stage, index) => (
        <li key={stage} aria-current={index === step ? 'step' : undefined} className={index < step ? 'is-done' : undefined}>
          {index < step ? <button type="button" onClick={() => moveTo(index)}><Check size={16} aria-hidden="true" />{stage}</button> : <span>{stage}</span>}
        </li>
      ))}
    </ol>
    <h1 tabIndex={-1} ref={heading}>{['На какой доход ты хочешь выйти?', 'Что входит в пакет?', 'Чек за пакет'][step]}</h1>

    {step < 2 && <form className="calc-wizard calc-target" onSubmit={advance} noValidate>
      {step === 0 ? <>
        <div className="calc-facts">
          <AmountField id="target-income" label="Желаемый доход на руки, ₽/мес." value={inputs.income} update={value => setInput('income', value)} placeholder="100 000" />
          <AmountField id="target-hours" label="Рабочих часов в месяц" value={inputs.workHours} update={value => setInput('workHours', value)} placeholder="120" decimal />
        </div>
        <fieldset className="calc-costs">
          <legend>По желанию</legend>
          <div className="calc-facts">
            <AmountField id="target-nonclient" label="Часы без клиентов" value={inputs.reservedHours} update={value => setInput('reservedHours', value)} placeholder="0" decimal optional />
            <AmountField id="target-planned" label="Проектов в месяц" value={inputs.planned} update={value => setInput('planned', value)} placeholder="По загрузке" optional />
            <AmountField id="target-expenses" label="Расходы в месяц, ₽" value={inputs.expenses} update={value => setInput('expenses', value)} placeholder="0" optional />
            <AmountField id="target-project-cost" label="Расходы на проект, ₽" value={inputs.projectCost} update={value => setInput('projectCost', value)} placeholder="0" optional />
            <AmountField id="target-tax" label="Налог и комиссии, %" value={inputs.tax} update={value => setInput('tax', value)} placeholder="0" decimal optional />
          </div>
        </fieldset>
      </> : <>
        <fieldset className="calc-package-tasks">
          <legend>Отметь свои задачи</legend>
          <div className="calc-chips">
            {tasks.map(task => <label key={task}>
              <input type="checkbox" checked={selected.includes(task)} onChange={event => {
                const checked = event.target.checked;
                setEditedTasks(checked ? [...selected, task] : selected.filter(item => item !== task));
                setError('');
              }} />
              <span>{task}</span>
            </label>)}
          </div>
        </fieldset>
        <div className="calc-package-hours">
          <AmountField id="target-package-hours" label="Часы на весь пакет в месяц" value={packageTime}
            update={value => { setPackageTime(value); setError(''); }} placeholder="40" decimal />
          <p>Сложи часы по выбранным задачам</p>
        </div>
      </>}
      {error && <p role="alert" className="calc-target-note">{error}</p>}
      <button className="button calc-accent-button" type="submit">
        {step === 0 ? 'Дальше к пакету' : 'Показать цену'} <ArrowRight size={18} aria-hidden="true" />
      </button>
    </form>}

    {step === 2 && quote && 'hours' in target && <div className="calc-quote-layout">
      <section className="calc-result calc-quote-price" aria-label="Расчёт цены пакета">
        <p className="calc-hourly-rate">{format.format(quote.price)} <span>₽</span></p>
        <p className="calc-result-note">За пакет в месяц · {format.format(packageHours)} ч</p>
        <dl className="calc-target-metrics">
          <div><dt>Проектов в расчёте</dt><dd>{quote.count}</dd></div>
          <div><dt>На руки за месяц</dt><dd>{rubles(quote.net)}</dd></div>
        </dl>
        <div className="calc-quote-context">
          <p>Тот же объём по твоей ставке <strong>{rubles(rate * packageHours)}</strong></p>
          <p className="calc-price-method">На клиентов выделено {format.format(target.hours)} ч в месяц</p>
          {quote.minimum < quote.price && <p className="calc-price-method">Минимум {rubles(quote.minimum)}, цена округлена вверх</p>}
        </div>
      </section>
      <ClientOffer price={quote.price} scope={scope} drafts={drafts}
        updateDraft={(client, value) => setOfferDraft({ key: offerKey, messages: { ...drafts, [client]: value } })} />
      {lesson.botUrl && <a className="text-link calc-lesson-link" href={lesson.botUrl}>{lesson.title} · урок в Telegram <ArrowRight size={18} aria-hidden="true" /></a>}
    </div>}
  </>;
}

function CalculatorPage() {
  const nextId = useRef(2);
  const [projects, setProjects] = useState<Project[]>([{ id: 1, price: '', hours: '', tasks: [] }]);
  const [submitted, setSubmitted] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [activeView, setActiveView] = useState<'rate' | 'quote'>('rate');
  const [quoteStarted, setQuoteStarted] = useState(false);
  const result = useRef<HTMLElement>(null);
  const quoteHeading = useRef<HTMLHeadingElement>(null);

  const values = projects.map(project => ({
    id: project.id, price: readAmount(project.price), hours: readAmount(project.hours, 2),
  }));
  const ready = values.every(({ price, hours }) => price !== null && hours !== null && hours > 0 && hours <= 744);
  const totalPrice = values.reduce((sum, project) => sum + (project.price ?? 0), 0);
  const totalHours = values.reduce((sum, project) => sum + (project.hours ?? 0), 0);
  const rate = totalHours > 0 ? totalPrice / totalHours : 0;
  const estimate = submitted && ready;
  const benchmarkText = rate < hourlyBenchmark.low ? 'Твоя ставка ниже ориентира'
    : rate > hourlyBenchmark.high ? 'Твоя ставка выше ориентира' : 'Твоя ставка близка к ценам из каталога';
  const currentTasks = [...new Set(projects.flatMap(project => project.tasks))];
  const showingQuote = activeView === 'quote';

  function openQuote() {
    flushSync(() => {
      setQuoteStarted(true);
      setActiveView('quote');
    });
    quoteHeading.current?.focus({ preventScroll: true });
    quoteHeading.current?.scrollIntoView({ block: 'start' });
  }

  function returnToRate() {
    flushSync(() => setActiveView('rate'));
    result.current?.focus({ preventScroll: true });
    result.current?.scrollIntoView({ block: 'start' });
  }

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
      <a className="skip-link" href="#calculator-main">К калькулятору</a>
      <header className="calc-header">
        <nav className="shell calc-nav" aria-label="Навигация">
          <a className="brand" href="../">Дорогой СММ</a>
          {showingQuote && <button type="button" onClick={returnToRate}>К ставке</button>}
        </nav>
      </header>
      <main id="calculator-main" className={showingQuote ? 'shell calc-main calc-quote-page' : 'shell calc-main'} tabIndex={-1}>
        <div hidden={showingQuote}>
          <div className="calc-hero">
            <h1 className="display-heading">Сколько стоит твой час?</h1>
            <p>Укажи оплату и время по проектам за один и тот же месяц</p>
          </div>

          <form id="calculator" className="calc-form" onSubmit={showEstimate} noValidate>
            <div className="calc-projects">
              {projects.map(({ id, price, hours, tasks: projectTasks }, index) => {
                const parsed = values[index];
                return <fieldset className="calc-project" key={id}>
                  <legend>Проект {index + 1}</legend>
                  <div className="calc-facts">
                    <AmountField id={'project-price-' + id} label="Оплата за месяц" value={price} placeholder="30 000" unit="₽"
                      update={value => updateProject(id, 'price', value)}
                      error={showErrors && parsed.price === null ? 'Укажи оплату от 0 ₽' : undefined} />
                    <AmountField id={'project-hours-' + id} label="Часы за тот же месяц" value={hours} placeholder="60" unit="ч"
                      hint="Включи переписку, созвоны и правки"
                      update={value => updateProject(id, 'hours', value)} decimal
                      error={showErrors && (parsed.hours === null || parsed.hours <= 0 || parsed.hours > 744) ? 'Укажи от 0,01 до 744 ч' : undefined} />
                  </div>
                  <fieldset className="calc-current-tasks">
                    <legend>Задачи на проекте · по желанию</legend>
                    <div className="calc-chips">
                      {commonTasks.map(task => <label key={task}><input type="checkbox" checked={projectTasks.includes(task)} onChange={event => {
                        const checked = event.target.checked;
                        setProjects(previous => previous.map(project => project.id === id ? {
                          ...project, tasks: checked ? [...project.tasks, task] : project.tasks.filter(item => item !== task),
                        } : project));
                      }} /><span>{task}</span></label>)}
                    </div>
                  </fieldset>
                  {projects.length > 1 && <button className="calc-remove" aria-label={`Убрать проект ${index + 1}`} type="button" onClick={() => {
                    setProjects(previous => previous.filter(project => project.id !== id));
                    resetResult();
                  }}>Убрать проект</button>}
                </fieldset>;
              })}
            </div>
            <div className="calc-form-actions">
              <button type="button" className="calc-add" onClick={addProject}><Plus size={17} aria-hidden="true" /> Добавить проект</button>
              <button type="submit" className="button calc-accent-button calc-submit">Посчитать мой час <ArrowDown size={18} aria-hidden="true" /></button>
            </div>
          </form>

          {estimate && (
            <section id="estimate" className="calc-result" aria-labelledby="estimate-heading" ref={result} tabIndex={-1}>
              <div className={values.length > 1 ? 'calc-rate-summary calc-rate-summary-split' : 'calc-rate-summary'}>
                <div>
                  <h2 id="estimate-heading">Твоя ставка за час</h2>
                  <p className="calc-hourly-rate">{format.format(Math.round(rate))} <span>₽/ч</span></p>
                  <p className="calc-result-note">{rubles(totalPrice)} за {format.format(totalHours)} ч · до налогов и расходов</p>
                </div>
                {values.length > 1 && <ul className="calc-project-breakdown" aria-label="Ставки по проектам">
                  {values.map((project, index) => <li key={project.id}>
                    <span>Проект {index + 1} <small>{format.format(project.hours ?? 0)} ч за месяц</small></span>
                    <strong>{rateLabel((project.price ?? 0) / (project.hours ?? 1))}</strong>
                  </li>)}
                </ul>}
              </div>
              <div className="calc-rate-bottom">
                <div className="calc-comparison">
                  <strong>{benchmarkText}</strong>
                  <p>{format.format(hourlyBenchmark.low)}–{rubles(hourlyBenchmark.high)} в час по <a href={hourlyBenchmark.url} target="_blank" rel="noreferrer">{hourlyBenchmark.count} предложениям Workspace</a>, включая агентства</p>
                </div>
                <button type="button" className="button calc-accent-button calc-result-action" onClick={openQuote}>Рассчитать новый чек <ArrowRight size={18} aria-hidden="true" /></button>
              </div>
            </section>
          )}
        </div>
        {quoteStarted && <div hidden={!showingQuote}>
          <QuoteSteps rate={rate} projectTasks={currentTasks} heading={quoteHeading} />
        </div>}
      </main>
      <footer className="shell calc-footer">
        <a href="../">Дорогой СММ</a>
        {showingQuote ? <button type="button" onClick={returnToRate}>К ставке</button> : <a href="#calculator">К расчёту</a>}
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<CalculatorPage />);
