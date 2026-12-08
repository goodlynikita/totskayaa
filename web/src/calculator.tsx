import { useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, Check, ChevronDown, ClipboardCopy, Plus } from 'lucide-react';
import '@fontsource-variable/manrope';
import './style.css';
import './calculator.css';
import { courseLessons, hourlyBenchmark, lesson, painPoints, tasks } from './calculator-data';

const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const rubles = (value: number) => format.format(Math.round(value)) + ' ₽';
const rateLabel = (value: number) => rubles(value) + '/ч';

type Project = { id: number; price: string; hours: string };
type Task = (typeof tasks)[number];
type PainId = (typeof painPoints)[number]['id'];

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
  const [projectHours, setProjectHours] = useState('');
  const [plannedProjects, setPlannedProjects] = useState('');
  const [expenses, setExpenses] = useState('');
  const [projectCost, setProjectCost] = useState('');
  const [tax, setTax] = useState('');
  const [calculation, setCalculation] = useState<{ minimum: number; price: number; count: number; typical: number } | null>(null);
  const [error, setError] = useState('');

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetIncome = readAmount(income);
    const hours = readAmount(available, 2);
    const typical = projectHours.trim() ? readAmount(projectHours, 2) : averageHours;
    const fixed = readAmount(expenses || '0');
    const variable = readAmount(projectCost || '0');
    const percent = readAmount(tax || '0', 2);
    const planned = readAmount(plannedProjects || '0');

    if (targetIncome === null || targetIncome <= 0 || hours === null || hours <= 0 || hours > 744 ||
        typical === null || typical <= 0 || fixed === null || variable === null || percent === null || percent >= 100 || planned === null) {
      setError('Проверь цифры. Укажи положительный доход и часы, а налог — от 0 до 99,99%.');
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
    setCalculation({ minimum: Math.ceil(exact), price, count, typical });
    updateTarget(price);
  }

  return <details className="calc-disclosure calc-target" open>
    <summary>Какой чек поставить за новый проект? <ChevronDown size={18} aria-hidden="true" /></summary>
    <form onSubmit={calculate} noValidate onChange={() => {
      setCalculation(null);
      setError('');
      updateTarget(null);
    }}>
      <p>Посчитай нижнюю границу цены по методу Вики. Из доступных часов вычти время на поиск клиентов и админку.</p>
      <div className="calc-facts">
        <AmountField id="target-income" label="Хочу получать в месяц, ₽" value={income} update={setIncome} placeholder="100 000" />
        <AmountField id="target-hours" label="Часов в месяц на проекты" value={available} update={setAvailable} placeholder="120" decimal />
      </div>
      <details className="calc-target-extras">
        <summary>Уточнить объём, расходы и налог</summary>
        <div className="calc-facts">
          <AmountField id="target-project-hours" label="Часов на новый проект" value={projectHours} update={setProjectHours} placeholder={format.format(averageHours)} decimal optional />
          <AmountField id="target-planned" label="Сколько проектов планируешь" value={plannedProjects} update={setPlannedProjects} placeholder="По доступным часам" optional />
          <AmountField id="target-expenses" label="Общие расходы в месяц, ₽" value={expenses} update={setExpenses} placeholder="0" optional />
          <AmountField id="target-project-cost" label="Расходы на один проект, ₽" value={projectCost} update={setProjectCost} placeholder="0" optional />
          <AmountField id="target-tax" label="Налог, %" value={tax} update={setTax} placeholder="0" decimal optional />
        </div>
      </details>
      <button className="button button-cream" type="submit">Рассчитать минимальный чек</button>
      {error && <p className="calc-target-note" role="alert">{error}</p>}
      {calculation && <div className="calc-target-note" role="status">
        <strong>От {rubles(calculation.price)} за проект</strong>
        <p>Минимум {rubles(calculation.minimum)}. В расчёте проектов — {calculation.count}, часов на проект — {format.format(calculation.typical)}.</p>
        {calculation.minimum / calculation.typical > currentRate &&
          <p>Твоя текущая средняя ставка ниже той, которая нужна для этой цели.</p>}
      </div>}
    </form>
  </details>;
}

function CalculatorPage() {
  const nextId = useRef(2);
  const [projects, setProjects] = useState<Project[]>([{ id: 1, price: '', hours: '' }]);
  const [selectedTasks, setSelectedTasks] = useState<Task[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [targetPrice, setTargetPrice] = useState<number | null>(null);
  const [pain, setPain] = useState<PainId | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const result = useRef<HTMLElement>(null);
  const method = useRef<HTMLDetailsElement>(null);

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
  const suggestion = painPoints.find(point => point.id === pain);

  function resetResult() {
    setSubmitted(false);
    setTargetPrice(null);
    setCopyState('idle');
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
  const clientMessage = `Ведение стоит ${targetPrice !== null ? rubles(targetPrice) : '[новый чек]'} в месяц. В пакет входят ${scope}. Объём работ — [количество материалов и кругов правок]. Дополнительные задачи согласуем отдельно.`;

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(clientMessage);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  }

  return (
    <>
      <a className="skip-link" href="#calculator">К калькулятору</a>
      <header className="calc-header">
        <nav className="shell calc-nav" aria-label="Навигация">
          <a className="brand" href="../">Дорогой СММ</a>
          <a href="#lesson">Бесплатный материал</a>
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
          <details className="calc-tasks">
            <summary>Какие задачи учесть в часах? <ChevronDown size={18} aria-hidden="true" /></summary>
            <p>Отметь задачи для шаблона предложения. Прибавь к часам проекта время на переписку и согласования.</p>
            <div className="calc-task-options">
              {tasks.map(task => <label key={task}>
                <input type="checkbox" checked={selectedTasks.includes(task)} onChange={event => {
                  setSelectedTasks(previous => event.target.checked ? [...previous, task] : previous.filter(item => item !== task));
                  setCopyState('idle');
                }} />{task}
              </label>)}
            </div>
          </details>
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
            <a className="calc-source-link" href="#method" onClick={() => { if (method.current) method.current.open = true; }}>Как получилась ставка и откуда данные</a>
          </section>

          <section id="cheatsheet" className="calc-guide" aria-labelledby="guide-title">
            <h2 id="guide-title">Как пересмотреть чек</h2>
            <p>{values.length > 1 ? 'Начни с проекта, где ставка ниже остальных. Проверь, сколько времени съедают правки и задачи сверх договора.' : 'Сверь фактические часы с тем, о чём договорилась. Повторяющиеся допработы вынеси в отдельную строку прайса.'}</p>
            <p>Действующему клиенту покажи, как изменился объём, и согласуй дату перехода на новую цену.</p>
            <PriceTarget averageHours={totalHours / projects.length} currentRate={rate}
              updateTarget={target => { setTargetPrice(target); setCopyState('idle'); }} />
            <h3>Что написать новому клиенту</h3>
            <blockquote>{clientMessage}</blockquote>
            <button type="button" className="button button-cream" onClick={copyMessage}>
              {copyState === 'copied' ? <Check size={17} aria-hidden="true" /> : <ClipboardCopy size={17} aria-hidden="true" />}
              {copyState === 'copied' ? 'Сообщение скопировано' : 'Скопировать шаблон'}
            </button>
            {copyState === 'error' && <p role="status">Выдели и скопируй текст сообщения вручную.</p>}
            <a className="text-link calc-guide-next" href="#lesson">Как обосновать цену клиенту <ArrowDown size={16} aria-hidden="true" /></a>
          </section>
        </>}
        <section id="lesson" className="calc-lesson" aria-labelledby="lesson-title">
          <p className="kicker">Бесплатный урок</p>
          <h2 id="lesson-title">{lesson.title}</h2>
          <p>Как объяснить клиенту, за что он платит и почему цена может быть выше.</p>
          {lesson.botUrl
            ? <a className="button button-cream" href={lesson.botUrl}>Получить урок в Telegram <ArrowRight size={18} aria-hidden="true" /></a>
            : <p className="calc-lesson-status">Ссылка на видео в Telegram появится здесь. <a href={estimate ? '#cheatsheet' : '#calculator'}>{estimate ? 'Открыть бесплатный шаблон' : 'Рассчитать цену и получить бесплатный шаблон'}</a></p>}
          <details className="calc-disclosure calc-pain">
            <summary>Что мешает поднять чек? <ChevronDown size={18} aria-hidden="true" /></summary>
            <fieldset>
              <legend className="sr-only">Выбери, что сложнее всего</legend>
              {painPoints.map(point => (
                <label key={point.id}>
                  <input type="radio" name="pain" value={point.id} checked={pain === point.id} onChange={() => setPain(point.id)} />
                  {point.label}
                </label>
              ))}
            </fieldset>
            {suggestion && <p role="status">{suggestion.hint}</p>}
          </details>
        </section>

        <section id="course" className="calc-course" aria-labelledby="course-title">
          <p className="kicker">Мини-курс «Дорогой СММ»</p>
          <h2 id="course-title">От новой цены к новому клиенту</h2>
          <p>За 7 дней соберёшь прайс, КП и отчёт для своего проекта.</p>
          <details className="calc-disclosure">
            <summary>Что будет на четырёх уроках <ChevronDown size={18} aria-hidden="true" /></summary>
            <ol>
              {courseLessons.map(({ title, outcome }) => <li key={title}><strong>{title}</strong><p>{outcome}</p></li>)}
            </ol>
            <p>Плюс практикум по кейсу и шаблоны КП, отчёта и брифа.</p>
          </details>
          <a className="button button-cream" href="../#tariffs">Выбрать формат обучения <ArrowRight size={18} aria-hidden="true" /></a>
        </section>

        <details id="method" className="calc-disclosure calc-method" ref={method}>
          <summary>Как считается час и чек <ChevronDown size={18} aria-hidden="true" /></summary>
          <p>Фактическая ставка — сумма полученных оплат, делённая на сумму часов. Час проекта считается по его оплате и часам.</p>
          <p>Сверка на 9 декабря 2026 года охватывает {hourlyBenchmark.count} опубликованных часовых ставок в каталоге SMM-подрядчиков Workspace. В выборке от {rateLabel(hourlyBenchmark.fullLow)} до {rateLabel(hourlyBenchmark.fullHigh)}, медиана — {rateLabel(hourlyBenchmark.median)}. В сравнении используется округлённый интервал для центральной половины выборки. Ставки каталога отражают предложения подрядчиков, включая агентства.</p>
          <p>Минимальный чек учитывает желаемый чистый доход, число проектов, общие расходы, затраты на проект и налог. Число проектов определяется доступными часами и объёмом нового проекта. Для предложения клиенту сумма округляется вверх до тысячи.</p>
          <p><a href={hourlyBenchmark.url} target="_blank" rel="noreferrer">Каталог SMM-подрядчиков Workspace</a></p>
        </details>
      </main>
      <footer className="shell calc-footer"><a href="../">Дорогой СММ</a><a href="../#program">Программа мини-курса</a></footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<CalculatorPage />);
