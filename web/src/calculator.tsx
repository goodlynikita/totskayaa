import { useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, Check, ChevronDown, ClipboardCopy, Plus } from 'lucide-react';
import '@fontsource-variable/manrope';
import './style.css';
import './calculator.css';
import { hourlyBenchmark, lesson, tasks } from './calculator-data';

const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const rubles = (value: number) => format.format(Math.round(value)) + ' ₽';
const rateLabel = (value: number) => rubles(value) + '/ч';

type Project = { id: number; price: string; hours: string };
type Task = (typeof tasks)[number];
type Client = 'new' | 'existing';

function readAmount(value: string, decimals = 0) {
  const normalized = value.trim().replace(/[\u00a0\u202f ]/g, '').replace(',', '.');
  if (!(decimals ? /^\d{1,7}(?:\.\d{1,2})?$/ : /^\d{1,7}$/).test(normalized)) return null;
  return Number(normalized);
}

function AmountField({ id, label, value, update, placeholder, decimal = false, error, optional = false }: {
  id: string; label: string; value: string; update: (value: string) => void;
  placeholder?: string; decimal?: boolean; error?: string; optional?: boolean;
}) {
  return <div className="calc-amount">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="text" inputMode={decimal ? 'decimal' : 'numeric'} maxLength={13}
      required={!optional} value={value} placeholder={placeholder} aria-invalid={!!error || undefined}
      aria-describedby={error ? id + '-error' : undefined} onChange={event => update(event.target.value)} />
    {error && <p className="calc-error" id={id + '-error'}>{error}</p>}
  </div>;
}

function PriceTarget({ averageHours, currentRate, updateTarget }: {
  averageHours: number; currentRate: number; updateTarget: (target: number | null) => void;
}) {
  const [income, setIncome] = useState('');
  const [available, setAvailable] = useState('');
  const [nonClientHours, setNonClientHours] = useState('');
  const [projectHours, setProjectHours] = useState('');
  const [plannedProjects, setPlannedProjects] = useState('');
  const [expenses, setExpenses] = useState('');
  const [projectCost, setProjectCost] = useState('');
  const [tax, setTax] = useState('');
  const [calculation, setCalculation] = useState<{
    minimum: number; price: number; count: number; typical: number; capacity: number; net: number; freeHours: number;
  } | null>(null);
  const [error, setError] = useState('');

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetIncome = readAmount(income);
    const workHours = readAmount(available, 2);
    const reservedHours = readAmount(nonClientHours || '0', 2);
    const typical = projectHours.trim() ? readAmount(projectHours, 2) : averageHours;
    const fixed = readAmount(expenses || '0');
    const variable = readAmount(projectCost || '0');
    const percent = readAmount(tax || '0', 2);
    const planned = readAmount(plannedProjects || '0');

    if (targetIncome === null || targetIncome <= 0 || workHours === null || workHours <= 0 || workHours > 744 || reservedHours === null ||
        typical === null || typical <= 0 || fixed === null || variable === null || percent === null || percent >= 100 || planned === null) {
      setError('Проверь цифры. Укажи положительный доход и часы, а налог — от 0 до 99,99%.');
      return;
    }

    const hours = workHours - reservedHours;
    if (hours <= 0) {
      setError('Часы без клиентов должны быть меньше рабочего времени за месяц.');
      return;
    }
    const capacity = Math.floor((hours + 1e-9) / typical);
    if (capacity < 1) {
      setError('При таком бюджете времени один проект не помещается. Поправь доступные часы или объём работ.');
      return;
    }
    if (planned > capacity) {
      setError(`При таком объёме помещается проектов: ${capacity}. Уменьши число проектов или добавь доступные часы.`);
      return;
    }
    const count = planned || capacity;
    const exact = ((targetIncome + fixed) / count + variable) / (1 - percent / 100);
    const price = Math.ceil(exact / 1000) * 1000;
    setCalculation({
      minimum: Math.ceil(exact), price, count, typical, capacity,
      net: price * count * (1 - percent / 100) - fixed - variable * count,
      freeHours: Math.max(0, hours - typical * count),
    });
    updateTarget(price);
  }

  return <div className="calc-target">
    <form onSubmit={calculate} noValidate onChange={() => {
      setCalculation(null);
      setError('');
      updateTarget(null);
    }}>
      <p>За объём нового проекта беру среднее по твоим проектам. Его можно уточнить вместе с расходами и временем на поиск клиентов.</p>
      <div className="calc-facts">
        <AmountField id="target-income" label="Желаемый чистый доход в месяц, ₽" value={income} update={setIncome} placeholder="100 000" />
        <AmountField id="target-hours" label="Рабочих часов в месяц" value={available} update={setAvailable} placeholder="120" decimal />
      </div>
      <details className="calc-target-extras calc-disclosure">
        <summary>Часы без клиентов, расходы и налог <ChevronDown size={18} aria-hidden="true" /></summary>
        <div className="calc-facts">
          <AmountField id="target-nonclient" label="Часов без клиентов" value={nonClientHours} update={setNonClientHours} placeholder="0" decimal optional />
          <AmountField id="target-project-hours" label="Часов на новый проект" value={projectHours} update={setProjectHours} placeholder={format.format(averageHours)} decimal optional />
          <AmountField id="target-planned" label="Сколько проектов планируешь" value={plannedProjects} update={setPlannedProjects} placeholder="По доступным часам" optional />
          <AmountField id="target-expenses" label="Общие расходы в месяц, ₽" value={expenses} update={setExpenses} placeholder="0" optional />
          <AmountField id="target-project-cost" label="Расходы на один проект, ₽" value={projectCost} update={setProjectCost} placeholder="0" optional />
          <AmountField id="target-tax" label="Налог и комиссии, %" value={tax} update={setTax} placeholder="0" decimal optional />
        </div>
        <p className="calc-target-formula">По формуле из пособия сначала делим желаемый доход и общие расходы на число проектов. Затем добавляем расходы на один проект и учитываем налог и комиссии.</p>
      </details>
      <button className="button button-cream" type="submit">Рассчитать минимальный чек</button>
      {error && <p className="calc-target-note" role="alert">{error}</p>}
      {calculation && <div className="calc-target-note" role="status">
        <strong>От {rubles(calculation.price)} за проект</strong>
        <p>Точная нижняя граница — {rubles(calculation.minimum)}. Чек для предложения округлён вверх до тысячи.</p>
        <dl className="calc-target-metrics">
          <div><dt>Чистыми за месяц</dt><dd>{rubles(calculation.net)}</dd></div>
          <div><dt>Проектов в плане</dt><dd>{calculation.count} из {calculation.capacity}</dd></div>
          <div><dt>Свободных часов на клиентов</dt><dd>{format.format(calculation.freeHours)} ч</dd></div>
        </dl>
        <p>Расчёт для проектов одинакового объёма, по {format.format(calculation.typical)} ч каждый.</p>
        {calculation.minimum / calculation.typical > currentRate &&
          <p>Твоя текущая средняя ставка ниже той, которая нужна для этой цели.</p>}
      </div>}
    </form>
  </div>;
}

function CalculatorPage() {
  const nextId = useRef(2);
  const [projects, setProjects] = useState<Project[]>([{ id: 1, price: '', hours: '' }]);
  const [selectedTasks, setSelectedTasks] = useState<Task[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [targetPrice, setTargetPrice] = useState<number | null>(null);
  const [copyState, setCopyState] = useState<{ client: Client; success: boolean } | null>(null);
  const result = useRef<HTMLElement>(null);

  const values = projects.map(project => ({
    id: project.id, price: readAmount(project.price), hours: readAmount(project.hours, 2),
  }));
  const ready = values.every(({ price, hours }) => price !== null && hours !== null && hours > 0 && hours <= 744);
  const totalPrice = values.reduce((sum, project) => sum + (project.price ?? 0), 0);
  const totalHours = values.reduce((sum, project) => sum + (project.hours ?? 0), 0);
  const rate = totalHours > 0 ? totalPrice / totalHours : 0;
  const estimate = submitted && ready;
  const benchmarkText = rate < hourlyBenchmark.low ? 'Ниже типичного диапазона в выборке'
    : rate > hourlyBenchmark.high ? 'Выше типичного диапазона в выборке' : 'В типичном диапазоне выборки';

  function resetResult() {
    setSubmitted(false);
    setTargetPrice(null);
    setCopyState(null);
  }

  function updateProject(id: number, field: 'price' | 'hours', value: string) {
    setProjects(previous => previous.map(project => project.id === id ? { ...project, [field]: value } : project));
    resetResult();
  }

  function addProject() {
    const id = nextId.current++;
    flushSync(() => {
      setProjects(previous => [...previous, { id, price: '', hours: '' }]);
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

  const scope = selectedTasks.length ? selectedTasks.map(task => task.toLowerCase()).join(', ') : '[задачи]';
  const quote = targetPrice !== null ? rubles(targetPrice) : '[новый чек]';
  const messages = {
    new: `Для задачи [цель клиента] предлагаю ведение за ${quote} в месяц. В пакет входят ${scope}. Объём — [материалы, площадки и круги правок]. Дополнительные работы согласуем отдельно.`,
    existing: `За [период] мы сделали [работы] и получили [подтверждённый результат]. С [дата] ведение в согласованном объёме будет стоить ${quote} в месяц. Если важно сохранить текущий бюджет, могу предложить пакет с меньшим объёмом.`,
  };

  async function copyMessage(client: Client) {
    try {
      await navigator.clipboard.writeText(messages[client]);
      setCopyState({ client, success: true });
    } catch {
      setCopyState({ client, success: false });
    }
  }

  return (
    <>
      <a className="skip-link" href="#calculator">К калькулятору</a>
      <header className="calc-header">
        <nav className="shell calc-nav" aria-label="Навигация">
          <a className="brand" href="../">Дорогой СММ</a>
          {estimate && <a href="#cheatsheet">Шпаргалка к расчёту</a>}
        </nav>
      </header>
      <main className="shell calc-main">
        <div className="calc-hero">
          <h1 className="display-heading">Сколько стоит твой час?</h1>
          <p>Введи оплату и часы по каждому проекту за один и тот же месяц.</p>
        </div>

        <form id="calculator" className="calc-form" onSubmit={showEstimate} noValidate>
          <div className="calc-projects">
            {projects.map(({ id, price, hours }, index) => {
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
            <h2 id="estimate-heading">Твоя фактическая ставка</h2>
            <p className="calc-hourly-rate">{rateLabel(rate)}</p>
            <p className="calc-result-note">{rubles(totalPrice)} за {format.format(totalHours)} ч работы · до налогов и расходов</p>
            <div className="calc-comparison">
              <strong>{benchmarkText}</strong>
              <p>В выборке SMM-подрядчиков Workspace середина — примерно {rateLabel(hourlyBenchmark.low)} – {rateLabel(hourlyBenchmark.high)}. Это ставки подрядчиков для клиентов.</p>
            </div>
            {values.length > 1 && <ul className="calc-project-breakdown" aria-label="Ставки по проектам">
              {values.map((project, index) => <li key={project.id}><span>Проект {index + 1}</span><strong>{rateLabel((project.price ?? 0) / (project.hours ?? 1))}</strong></li>)}
            </ul>}
            <a className="button button-cream calc-result-action" href="#cheatsheet">Рассчитать новый чек <ArrowRight size={18} aria-hidden="true" /></a>
            <details id="method" className="calc-disclosure calc-method">
              <summary>Формула и источник для сравнения <ChevronDown size={18} aria-hidden="true" /></summary>
              <p>Фактическая ставка — сумма оплат, делённая на сумму часов. Ставка отдельного проекта считается по его оплате и часам.</p>
              <p>На 9 декабря 2026 года в выборке {hourlyBenchmark.count} опубликованных ставок SMM-подрядчиков, включая агентства. Диапазон выборки — от {rateLabel(hourlyBenchmark.fullLow)} до {rateLabel(hourlyBenchmark.fullHigh)}, медиана — {rateLabel(hourlyBenchmark.median)}. Для сравнения взята центральная половина выборки с округлением.</p>
              <p><a href={hourlyBenchmark.url} target="_blank" rel="noreferrer">Каталог SMM-подрядчиков Workspace</a></p>
            </details>
          </section>

          <section id="cheatsheet" className="calc-guide" aria-labelledby="guide-title">
            <h2 id="guide-title">От часовой ставки к новому чеку</h2>
            <p>{values.length > 1 ? 'Начни с проекта с самой низкой ставкой. Сверь фактические часы и задачи с договорённостями.' : 'Сверь фактические часы и задачи с договорённостями по проекту.'}</p>
            <ol className="calc-steps">
              <li>
                <h3>Посчитай свой минимум</h3>
                <PriceTarget averageHours={totalHours / projects.length} currentRate={rate}
                  updateTarget={target => { setTargetPrice(target); setCopyState(null); }} />
              </li>
              <li>
                <h3>Зафиксируй состав пакета</h3>
                <p>Укажи площадки, количество материалов и кругов правок. То, что выходит за этот объём, вынеси в допработы. Если у клиента меньше бюджет, предложи пакет с меньшим объёмом.</p>
                <fieldset className="calc-package">
                  <legend>Задачи для шаблона предложения</legend>
                  <div className="calc-task-options">
                    {tasks.map(task => <label key={task}>
                      <input type="checkbox" checked={selectedTasks.includes(task)} onChange={event => {
                        setSelectedTasks(previous => event.target.checked ? [...previous, task] : previous.filter(item => item !== task));
                        setCopyState(null);
                      }} />{task}
                    </label>)}
                  </div>
                </fieldset>
              </li>
              <li>
                <h3>Обсуди цену с клиентом</h3>
                <p>Для нового клиента привяжи пакет к его задаче. Для действующего возьми из отчёта подтверждённый результат, покажи, что изменилось за сопоставимый период, и предложи дату перехода.</p>
                <div className="calc-message-options">
                  {(['new', 'existing'] as const).map(client => (
                    <details key={client} className="calc-disclosure calc-message" open={client === 'new'}>
                      <summary>{client === 'new' ? 'Новому клиенту' : 'Действующему клиенту'} <ChevronDown size={18} aria-hidden="true" /></summary>
                      <blockquote>{messages[client]}</blockquote>
                      <button type="button" className="button button-cream" onClick={() => copyMessage(client)}>
                        {copyState?.client === client && copyState.success ? <Check size={17} aria-hidden="true" /> : <ClipboardCopy size={17} aria-hidden="true" />}
                        {copyState?.client === client && copyState.success ? 'Сообщение скопировано' : 'Скопировать шаблон'}
                      </button>
                      {copyState?.client === client && !copyState.success && <p role="status">Выдели и скопируй текст сообщения вручную.</p>}
                    </details>
                  ))}
                </div>
              </li>
            </ol>
            {lesson.botUrl && <a className="text-link calc-lesson-link" href={lesson.botUrl}>{lesson.title} · бесплатный урок в Telegram <ArrowRight size={18} aria-hidden="true" /></a>}
          </section>
        </>}
      </main>
      <footer className="shell calc-footer"><a href="../">Дорогой СММ</a><a href="#calculator">К расчёту</a></footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<CalculatorPage />);
