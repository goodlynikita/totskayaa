import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, Check, ClipboardCopy, Pencil, Plus, Printer, X } from 'lucide-react';
import '@fontsource-variable/manrope';
import '@fontsource/prata/latin-400.css';
import '@fontsource/prata/cyrillic-400.css';
import './style.css';
import './calculator.css';
import { hourlyBenchmark, lesson, taskGroups, tasks } from './calculator-data';
import {
  calculatePackage, emptyProject, estimateNet, exampleDraft, loadDraft, readAmount, readTarget, saveDraft,
  type CalculatorDraft, type Client, type Project, type QuoteDraft, type TargetInputs, type Task,
} from './calculator-model';

const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const rubles = (value: number) => format.format(Math.round(value)) + ' ₽';
const rateLabel = (value: number) => rubles(value) + '/ч';
const commonTasks = ['Контент-план', 'Тексты', 'Дизайн', 'Съёмка', 'Монтаж видео', 'Сторис', 'Публикации', 'Аналитика и отчёт'];
const list = new Intl.ListFormat('ru', { type: 'conjunction' });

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

function SettingsDialog({ dialog, id, title, children }: {
  dialog: RefObject<HTMLDialogElement | null>; id: string; title: string; children: ReactNode;
}) {
  return <dialog id={id} className="calc-dialog" ref={dialog} aria-labelledby={id + '-title'}>
    <form method="dialog" noValidate>
      <header>
        <h2 id={id + '-title'}>{title}</h2>
        <button type="submit" className="calc-icon-button" aria-label="Закрыть"><X size={22} aria-hidden="true" /></button>
      </header>
      <div className="calc-dialog-body">{children}</div>
      <button type="submit" className="button calc-accent-button calc-dialog-done">Готово</button>
    </form>
  </dialog>;
}

function TaskChips({ choices, selected, update }: {
  choices: Task[]; selected: Task[]; update: (next: Task[]) => void;
}) {
  return <div className="calc-chips">
    {choices.map(task => <label key={task}>
      <input type="checkbox" checked={selected.includes(task)} onChange={event =>
        update(event.target.checked ? [...selected, task] : selected.filter(item => item !== task))
      } />
      <span>{task}</span>
    </label>)}
  </div>;
}

const monthlyPrice = /(?:^Ведение (?:стоит |в таком объёме будет стоить )|\n\nСтоимость |\n\nЗа этот объём предлагаю )([\d ]+ ₽) в месяц/;
const rubleAmounts = /(\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d{1,2})?)[ \u00a0\u202f]*(?:₽|руб(?:\.|лей|ля|ль))/gi;

function refreshPriceInMessage(text: string, previous: string, next: string) {
  if (previous === next) return text;
  const oldPrice = previous.match(monthlyPrice);
  const newPrice = next.match(monthlyPrice);
  if (!oldPrice || !newPrice || previous.replace(monthlyPrice, '') !== next.replace(monthlyPrice, '')) return null;
  const oldAmount = readAmount(oldPrice[1].replace('₽', ''), 0, 13);
  const mentions = [...text.matchAll(rubleAmounts)].filter(match => readAmount(match[1], 2, 13) === oldAmount);
  if (!text.includes(oldPrice[0]) || mentions.length !== 1) return null;
  return text.replace(oldPrice[0], oldPrice[0].replace(oldPrice[1], newPrice[1]));
}

function ClientOffer({ price, selected, volume, goal, draft, update, isExample }: {
  price: number | null; selected: Task[]; volume: string; goal: string;
  draft: QuoteDraft; update: (patch: Partial<QuoteDraft>) => void; isExample: boolean;
}) {
  const [copy, setCopy] = useState<{ message: string; client: Client; ok: boolean } | null>(null);
  const { client } = draft;
  const scope = list.format(selected.map(task => task.toLowerCase()));
  const amount = price === null ? '' : rubles(price).replace(/\s+/g, ' ');
  const goalLine = goal ? 'Цель на месяц\n' + goal + '\n\n' : '';
  const volumeLine = volume ? '\n\nОбъём работ\n' + volume : '';
  const callScope = volume ? 'В пакете ' + volume.replace(/[.!?]+$/, '')
    : selected.length <= 3 && scope ? 'В пакете ' + scope
    : scope ? 'В пакете ' + list.format(selected.slice(0, 2).map(task => task.toLowerCase())) + ', детали пришлю после звонка' : '';
  const packageLine = scope ? 'В пакете ' + scope : '';
  const description = [goalLine.trim(), packageLine, volumeLine.trim()].filter(Boolean).join('\n\n');
  const messages = {
    call: 'Ведение стоит ' + amount + ' в месяц. ' + (callScope ? callScope + '. ' : '') + 'Подходит такой формат?',
    new: 'Здравствуйте! Собрала предложение по ведению соцсетей' + (description ? '\n\n' + description : '') +
      '\n\nСтоимость ' + amount + ' в месяц\n\nПодходит такой формат? Тогда давайте согласуем дату старта',
    existing: 'Привет! Хочу согласовать условия на следующий месяц' + (description ? '\n\n' + description : '') +
      '\n\nЗа этот объём предлагаю ' + amount +
      ' в месяц. Если удобнее сохранить текущий бюджет, давай выберем задачи, которые важнее всего сейчас',
  };
  const template = messages[client];
  const edited = draft.messages[client];
  const customized = edited && edited.text !== edited.template;
  const refreshed = customized ? refreshPriceInMessage(edited.text, edited.template, template) : template;
  const message = price === null ? '' : refreshed ?? edited?.text ?? template;
  const stale = refreshed === null;
  const status = !stale && copy?.client === client && copy.message === message ? copy : null;

  function changeMessage(value: string) {
    setCopy(null);
    update({ messages: { ...draft.messages, [client]: { text: value, template: stale ? edited?.template ?? template : template } } });
  }

  function useTemplate() {
    setCopy(null);
    const messages = { ...draft.messages };
    delete messages[client];
    update({ messages });
  }

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message.trim());
      setCopy({ message, client, ok: true });
    } catch {
      const textarea = document.getElementById('offer-message');
      if (textarea instanceof HTMLTextAreaElement) {
        textarea.focus();
        textarea.select();
      }
      setCopy({ message, client, ok: false });
    }
  }

  return <>
    <section className="calc-client-offer" aria-labelledby="offer-title">
      <header className="calc-offer-header">
        <h2 id="offer-title">Что сказать клиенту</h2>
        <fieldset className="calc-client-switch">
          <legend className="sr-only">Как вы общаетесь</legend>
          {([
            ['call', 'Созвон', 'На созвоне'], ['new', 'Новому', 'Новому клиенту'], ['existing', 'Текущему', 'Текущему клиенту'],
          ] as const).map(([option, label, accessibleLabel]) => <label key={option}>
            <input type="radio" name="client" aria-label={accessibleLabel} checked={client === option} onChange={() => update({ client: option })} />
            <span>{label}</span>
          </label>)}
        </fieldset>
      </header>
      {price === null ? <p className="calc-field-hint">Введи цену, чтобы получить текст</p> : <>
        {stale && <div className="calc-stale" role="status">
          <p>Проверь цену и состав в своём тексте</p>
          <button className="calc-text-button" type="button" onClick={() =>
            update({ messages: { ...draft.messages, [client]: { text: message, template } } })
          }>Текст проверен</button>
          <button className="calc-text-button" type="button" onClick={useTemplate}>Заменить шаблоном</button>
        </div>}
        <label className="sr-only" htmlFor="offer-message">{client === 'call' ? 'Фраза для созвона' : 'Текст сообщения'}</label>
        <textarea id="offer-message" className="calc-offer-text" rows={client === 'call' ? 3 : 7} maxLength={2400}
          value={message} onChange={event => changeMessage(event.target.value)} />
        <div className="calc-offer-actions">
          <button type="button" className="button calc-accent-button" onClick={copyMessage} disabled={!message.trim() || stale}>
            {status?.ok ? <Check size={17} aria-hidden="true" /> : <ClipboardCopy size={17} aria-hidden="true" />}
            {status?.ok ? 'Скопировано' : client === 'call' ? 'Скопировать фразу' : 'Скопировать сообщение'}
          </button>
          <button type="button" className="button calc-print-button" onClick={() => window.print()}>
            <Printer size={17} aria-hidden="true" /> КП в PDF
          </button>
        </div>
        {client === 'call' && <aside className="calc-objection">
          <p>Если говорят «Дорого»</p>
          <blockquote>Подскажите, в какой бюджет хотите уложиться? Посмотрим, какие задачи важнее всего оставить</blockquote>
        </aside>}
        <p className="sr-only" role="status">{status?.ok ? 'Текст скопирован' : ''}</p>
        {status && !status.ok && <p className="calc-field-hint" role="status">Текст выделен. Скопируй его вручную</p>}
      </>}
    </section>
    {price !== null && <article className="calc-print">
      <p className="calc-print-kicker">{isExample ? 'Пример предложения' : 'Коммерческое предложение'}</p>
      <h1>Ведение соцсетей</h1>
      <p className="calc-print-price">{rubles(price)} в месяц</p>
      {goal && <><h2>Цель на месяц</h2><p>{goal}</p></>}
      {selected.length > 0 && <>
        <h2>Что входит в пакет</h2>
        <ul>{selected.map(task => <li key={task}>{task}</li>)}</ul>
      </>}
      {volume && <><h2>Объём работ</h2><p>{volume}</p></>}
      <h2>Следующий шаг</h2>
      <p>Согласуем объём и дату старта</p>
    </article>}
  </>;
}

const quoteStages = ['Цель', 'Пакет', 'Цена'] as const;
const targetIds = {
  income: 'target-income', workHours: 'target-hours', planned: 'target-planned',
  reservedHours: 'target-nonclient', expenses: 'target-expenses', projectCost: 'target-project-cost', tax: 'target-tax',
};

function focusScreen(heading: HTMLElement | null) {
  heading?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function QuoteSteps({ rate, projectTasks, heading, draft, update, navigate, isExample }: {
  rate: number | null; projectTasks: Task[]; heading: RefObject<HTMLHeadingElement | null>;
  draft: QuoteDraft; update: (patch: Partial<QuoteDraft>) => void;
  navigate: (step: QuoteDraft['step']) => void; isExample: boolean;
}) {
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<{ field: 'hours' | 'planned'; message: string } | null>(null);
  const settings = useRef<HTMLDialogElement>(null);
  const { inputs } = draft;
  const selected = tasks.filter(task => (draft.tasks ?? projectTasks).includes(task));
  const packageHours = readAmount(draft.hours, 2) ?? 0;
  const target = readTarget(inputs);
  const result = 'error' in target || packageHours <= 0 || packageHours > 744
    ? null : calculatePackage(target, packageHours, rate ?? 0);
  const quote = result && 'suggested' in result ? result : null;
  const step = draft.step === 2 && !quote ? 1 : draft.step;
  const priceText = draft.price ?? (quote ? format.format(quote.suggested) : '');
  const amount = readAmount(priceText, 0, 13);
  const offerPrice = amount !== null && amount > 0 ? amount : null;
  const priceNeedsAttention = offerPrice === null || Boolean(quote && offerPrice < quote.minimum);
  const net = offerPrice !== null && quote && 'hours' in target ? Math.round(estimateNet(target, offerPrice, quote.count)) : null;

  function moveTo(next: QuoteDraft['step']) {
    flushSync(() => { navigate(next); setError(null); setSubmitted(false); });
    focusScreen(heading.current);
  }

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if ('error' in target) {
      if (step === 0 && target.field === 'planned') { moveTo(1); return; }
      if (step === 1 && target.field !== 'planned') moveTo(0);
      flushSync(() => setSubmitted(true));
      if (target.field !== 'income' && target.field !== 'workHours' && target.field !== 'planned') settings.current?.showModal();
      document.getElementById(targetIds[target.field])?.focus();
      return;
    }
    if (step === 0) { moveTo(1); return; }
    if (packageHours <= 0 || packageHours > 744 || (result && 'error' in result)) {
      const field = packageHours > 0 && packageHours <= target.hours && result ? 'planned' : 'hours';
      flushSync(() => setError({ field, message: result && 'error' in result ? result.error : 'Укажи от 0,01 до 744 ч на пакет' }));
      document.getElementById(field === 'planned' ? 'target-planned' : 'target-package-hours')?.focus();
      return;
    }
    moveTo(2);
  }

  function fieldError(field: keyof TargetInputs) {
    return submitted && 'error' in target && target.field === field ? target.error : undefined;
  }

  function setInput(field: keyof TargetInputs, value: string) {
    update({ inputs: { ...inputs, [field]: value } });
    setError(null);
  }

  return <>
    <ol className="calc-progress" aria-label="Шаги расчёта">
      {quoteStages.map((stage, index) => (
        <li key={stage} aria-current={index === step ? 'step' : undefined} className={index < step ? 'is-done' : undefined}>
          {index < step ? <button type="button" onClick={() => moveTo(index as 0 | 1)}><Check size={16} aria-hidden="true" />{stage}</button> : <span>{stage}</span>}
        </li>
      ))}
    </ol>
    <h1 tabIndex={-1} ref={heading}>{['Цель на месяц', 'Объём пакета', 'Цена пакета'][step]}</h1>

    {step < 2 && <form className="calc-wizard calc-target" onSubmit={advance} noValidate>
      {step === 0 ? <>
        <div className="calc-facts">
          <AmountField id="target-income" label="Доход на руки" unit="₽" value={inputs.income} update={value => setInput('income', value)} placeholder="100 000" error={fieldError('income')} />
          <AmountField id="target-hours" label="Рабочие часы" unit="ч" value={inputs.workHours} update={value => setInput('workHours', value)} placeholder="120" decimal error={fieldError('workHours')} />
        </div>
      </> : <>
        <div className="calc-facts">
          <AmountField id="target-package-hours" label="Часы на пакет" unit="ч" value={draft.hours}
            update={hours => { update({ hours }); setError(null); }} placeholder="40" decimal hint="За месяц, с общением и правками"
            error={error?.field === 'hours' ? error.message : undefined} />
          <AmountField id="target-planned" label="Проектов в месяц" value={inputs.planned} update={value => setInput('planned', value)}
            placeholder={quote ? String(quote.count) : 'По загрузке'} hint="Можно оставить пустым"
            error={fieldError('planned') ?? (error?.field === 'planned' ? error.message : undefined)} optional />
        </div>
      </>}
      <div className="calc-step-actions">
        <button className="button calc-accent-button" type="submit">
          {step === 0 ? 'Дальше к пакету' : 'Показать цену'} <ArrowRight size={18} aria-hidden="true" />
        </button>
        <button className="calc-text-button" type="button" aria-haspopup="dialog" onClick={() => settings.current?.showModal()}>
          {step === 0 ? 'Налоги, расходы и время без клиентов' : 'Задачи и детали для КП'} {step === 1 && selected.length > 0 && <span className="calc-count">{selected.length}</span>}
        </button>
      </div>
    </form>}
    {step < 2 && <SettingsDialog dialog={settings} id="quote-settings" title={step === 0 ? 'Уточнить расчёт' : 'Детали для клиента'}>
      {step === 0 ? <div className="calc-facts">
        <AmountField id="target-nonclient" label="Часы без клиентов" unit="ч" value={inputs.reservedHours} update={value => setInput('reservedHours', value)} placeholder="0" decimal optional error={fieldError('reservedHours')} />
        <AmountField id="target-expenses" label="Расходы за месяц" unit="₽" value={inputs.expenses} update={value => setInput('expenses', value)} placeholder="0" optional error={fieldError('expenses')} />
        <AmountField id="target-project-cost" label="Расходы на проект" unit="₽" value={inputs.projectCost} update={value => setInput('projectCost', value)} placeholder="0" optional error={fieldError('projectCost')} />
        <AmountField id="target-tax" label="Налог и комиссии" unit="%" value={inputs.tax} update={value => setInput('tax', value)} placeholder="0" decimal optional error={fieldError('tax')} />
      </div> : <>
        <div className="calc-facts calc-package-details">
          <div className="calc-amount">
            <label htmlFor="target-client-goal">Задача клиента</label>
            <input id="target-client-goal" maxLength={180} value={draft.goal} onChange={event => update({ goal: event.target.value })} placeholder="Рассказать о новых услугах" />
          </div>
          <div className="calc-amount">
            <label htmlFor="target-volume">Объём работ</label>
            <input id="target-volume" maxLength={180} value={draft.volume} onChange={event => update({ volume: event.target.value })} placeholder="8 постов в месяц" />
          </div>
        </div>
        {taskGroups.map(group => <fieldset className="calc-package-tasks" key={group.title}>
          <legend>{group.title}</legend>
          <TaskChips choices={group.items} selected={selected} update={next => update({ tasks: next })} />
        </fieldset>)}
      </>}
    </SettingsDialog>}

    {step === 2 && quote && 'hours' in target && <div className="calc-quote-layout">
      <section className="calc-result calc-quote-price" aria-label="Расчёт цены пакета">
        <label className="calc-price-label" htmlFor="offer-price">Цена для клиента за месяц</label>
        <div className="calc-edit-price">
          <input id="offer-price" inputMode="numeric" type="text" maxLength={18} value={priceText}
            className={priceText.length > 11 ? 'calc-price-compact' : undefined}
            onChange={event => update({ price: event.target.value })}
            onBlur={() => {
              if (draft.price !== null && offerPrice !== null) update({ price: format.format(offerPrice) });
            }} aria-invalid={offerPrice === null || undefined}
            aria-describedby={priceNeedsAttention || draft.price !== null ? 'offer-price-feedback' : undefined} />
          <span aria-hidden="true">₽ <Pencil size={15} /></span>
        </div>
        {(priceNeedsAttention || draft.price !== null) && <div className="calc-price-feedback" id="offer-price-feedback">
          {offerPrice === null ? <p>Введи цену больше 0 ₽</p> : offerPrice < quote.minimum
            ? <p className="calc-price-warning">Для твоей цели нужно ещё {rubles(quote.minimum - offerPrice)} за пакет</p>
            : null}
          {draft.price !== null && <button type="button" className="calc-text-button" onClick={() => update({ price: null })}>Вернуть расчётную цену</button>}
        </div>}
      </section>
      <ClientOffer price={offerPrice} selected={selected} goal={draft.goal.trim()} volume={draft.volume.trim()} draft={draft} update={update} isExample={isExample} />
      <section className="calc-quote-details" aria-label="Подробности расчёта">
        <dl className="calc-price-comparison">
          <div><dt>Минимум для твоей цели</dt><dd>{rubles(quote.minimum)}</dd></div>
          {rate !== null && <div><dt>Тот же объём по твоей ставке</dt><dd>{rubles(quote.current)}</dd></div>}
        </dl>
        <dl className="calc-target-metrics">
          <div><dt>Проектов в плане</dt><dd>{quote.count} <span>× {format.format(packageHours)} ч</span></dd></div>
          <div><dt>На руки за месяц</dt><dd>{net === null ? '…' : rubles(net)}</dd></div>
        </dl>
      </section>
      {lesson.botUrl && <a className="text-link calc-lesson-link" href={lesson.botUrl}>{lesson.title} · урок в Telegram <ArrowRight size={18} aria-hidden="true" /></a>}
    </div>}
  </>;
}

type CalculatorRoute = { view: CalculatorDraft['view']; step: QuoteDraft['step'] };

function CalculatorPage() {
  const [saved, setSaved] = useState(loadDraft);
  const [example, setExample] = useState<CalculatorDraft | null>(null);
  const draft = example ?? saved;
  const update = (change: (previous: CalculatorDraft) => CalculatorDraft) => {
    if (example) setExample(previous => previous && change(previous));
    else setSaved(change);
  };
  useEffect(() => saveDraft(saved), [saved]);

  const { projects, submitted, view } = draft;
  const [showErrors, setShowErrors] = useState(false);
  const [taskProjectId, setTaskProjectId] = useState<number | null>(null);
  const projectDialog = useRef<HTMLDialogElement>(null);
  const result = useRef<HTMLElement>(null);
  const rateHeading = useRef<HTMLHeadingElement>(null);
  const quoteHeading = useRef<HTMLHeadingElement>(null);
  const initialRoute = useRef<CalculatorRoute>({ view: saved.view, step: saved.quote.step });

  useEffect(() => {
    history.replaceState({ ...history.state, smm: initialRoute.current }, '');
    function goBack(event: PopStateEvent) {
      const route: CalculatorRoute | undefined = event.state?.smm;
      if (!route) return;
      flushSync(() => {
        setExample(null);
        setSaved(previous => ({ ...previous, view: route.view, quote: { ...previous.quote, step: route.step } }));
      });
      requestAnimationFrame(() => focusScreen(route.view === 'quote' ? quoteHeading.current : rateHeading.current));
    }
    window.addEventListener('popstate', goBack);
    return () => window.removeEventListener('popstate', goBack);
  }, []);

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
  const taskProject = projects.find(project => project.id === taskProjectId);
  const showingQuote = view === 'quote';

  function navigate(view: CalculatorRoute['view'], step = draft.quote.step) {
    if (!example && (view !== draft.view || step !== draft.quote.step)) {
      history.pushState({ ...history.state, smm: { view, step } }, '');
    }
    update(previous => ({ ...previous, view, quote: { ...previous.quote, step } }));
  }

  function openQuote() {
    flushSync(() => navigate('quote'));
    focusScreen(quoteHeading.current);
  }

  function returnToRate() {
    flushSync(() => navigate('rate'));
    focusScreen(rateHeading.current);
  }

  function toggleExample() {
    flushSync(() => {
      setExample(example ? null : exampleDraft());
      setShowErrors(false);
    });
    const heading = example
      ? saved.view === 'quote' ? quoteHeading.current : rateHeading.current
      : result.current;
    if (example) focusScreen(heading);
    else {
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start' });
    }
  }

  function changeProjects(change: (projects: Project[]) => Project[], clearResult = true) {
    update(previous => ({
      ...previous, projects: change(previous.projects), submitted: clearResult ? false : previous.submitted,
    }));
  }

  function updateProject(id: number, field: 'price' | 'hours', value: string) {
    changeProjects(previous => previous.map(project => project.id === id ? { ...project, [field]: value } : project));
  }

  function addProject() {
    const id = Math.max(...projects.map(project => project.id)) + 1;
    flushSync(() => {
      changeProjects(previous => [...previous, emptyProject(id)]);
      setShowErrors(false);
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
      update(previous => ({ ...previous, submitted: true }));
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
          {example ? <button type="button" onClick={toggleExample}>К своим цифрам</button>
            : showingQuote ? <button type="button" onClick={returnToRate}>К ставке</button>
            : <button type="button" onClick={toggleExample}>Открыть пример</button>}
        </nav>
      </header>
      <main id="calculator-main" className={showingQuote ? 'shell calc-main calc-quote-page' : 'shell calc-main'} tabIndex={-1}>
        {example && <p className="calc-demo-notice">Пример расчёта</p>}
        <div hidden={showingQuote}>
          <div className="calc-hero">
            <h1 tabIndex={-1} ref={rateHeading}>Твоя ставка за час</h1>
            <p>Оплата и часы работы за один месяц</p>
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
                    <AmountField id={'project-hours-' + id} label="Часы работы" value={hours} placeholder="60" unit="ч"
                      update={value => updateProject(id, 'hours', value)} decimal
                      error={showErrors && (parsed.hours === null || parsed.hours <= 0 || parsed.hours > 744) ? 'Укажи от 0,01 до 744 ч' : undefined} />
                  </div>
                  <div className="calc-project-actions">
                    <button className="calc-text-button" type="button" aria-haspopup="dialog" onClick={() => {
                      flushSync(() => setTaskProjectId(id));
                      projectDialog.current?.showModal();
                    }}>Задачи проекта {projectTasks.length > 0 && <span className="calc-count">{projectTasks.length}</span>}</button>
                    {projects.length > 1 && <button className="calc-text-button" aria-label={`Убрать проект ${index + 1}`} type="button" onClick={() => {
                      changeProjects(previous => previous.filter(project => project.id !== id));
                    }}>Убрать</button>}
                  </div>
                </fieldset>;
              })}
            </div>
            <p className="calc-field-hint calc-hours-hint">В часы входят созвоны, переписка и правки</p>
            <div className="calc-form-actions">
              <button type="submit" className="button calc-accent-button calc-submit">Посчитать ставку <ArrowDown size={18} aria-hidden="true" /></button>
              <button type="button" className="calc-text-button" onClick={addProject}><Plus size={17} aria-hidden="true" /> Добавить проект</button>
            </div>
          </form>
          <SettingsDialog dialog={projectDialog} id="project-tasks" title="Задачи проекта">
            {taskProject && <TaskChips choices={commonTasks} selected={taskProject.tasks} update={next =>
              changeProjects(previous => previous.map(project => project.id === taskProject.id ? { ...project, tasks: next } : project), false)
            } />}
          </SettingsDialog>

          {!estimate && <div className="calc-quick-link">
            <button className="calc-text-button" type="button" onClick={openQuote}>Сразу к цене пакета <ArrowRight size={18} aria-hidden="true" /></button>
          </div>}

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
                <button type="button" className="button calc-accent-button calc-result-action" onClick={openQuote}>Рассчитать цену пакета <ArrowRight size={18} aria-hidden="true" /></button>
              </div>
            </section>
          )}
        </div>
        {showingQuote && <div className="calc-quote-content">
          <QuoteSteps key={example ? 'example' : 'own'} rate={estimate ? rate : null} projectTasks={estimate ? currentTasks : []}
            heading={quoteHeading} draft={draft.quote} isExample={Boolean(example)}
            navigate={step => navigate('quote', step)}
            update={patch => update(previous => ({ ...previous, quote: { ...previous.quote, ...patch } }))} />
        </div>}
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<CalculatorPage />);
