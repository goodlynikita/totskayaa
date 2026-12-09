import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import './style.css';
import './calculator.css';
import {
  amountFormat, exampleCalculation, exampleQuote, hourlyFormat, loadCalculation, loadQuote,
  readAmount, saveCalculation, saveQuote, type Calculation, type ProjectQuote,
} from './calculator-model';
import { getClientScript, scriptSituations, type Situation } from './calculator-scripts';

type Step = 0 | 1 | 2;
type PageEntry = { step: Step; example: boolean };
type Field = 'pay' | 'hours' | 'projectHours' | 'projectPrice';
const sectionHeadings = ['calculator-title', 'project-title', 'scripts-title'] as const;

function readEntry(state: unknown): PageEntry {
  const entry = (state as { hourFlow?: Partial<PageEntry> } | null)?.hourFlow;
  return {
    step: entry?.step === 1 || entry?.step === 2 ? entry.step : 0,
    example: entry?.example === true,
  };
}

function focusSection(step: Step, animate = false) {
  const section = document.getElementById(sectionHeadings[step]) ?? document.getElementById(sectionHeadings[0]);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({
    block: 'start',
    behavior: animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto',
  });
}

function AmountField({ id, label, unit, value, onChange, onBlur, describedBy, error, placeholder }: {
  id: string; label: string; unit: '₽' | 'ч'; value: string;
  onChange: (value: string) => void; onBlur: () => void;
  describedBy?: string; error?: string; placeholder?: string;
}) {
  return <div className="hour-input">
    <label htmlFor={id}>{label}</label>
    <div className="hour-field">
      <input id={id} type="text" inputMode={unit === 'ч' ? 'decimal' : 'numeric'}
        maxLength={unit === 'ч' ? 14 : 20} value={value} placeholder={placeholder}
        onChange={event => onChange(event.target.value)} onBlur={onBlur}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={[error && id + '-error', describedBy].filter(Boolean).join(' ') || undefined} />
      <span aria-hidden="true">{unit}</span>
    </div>
    {error && <p className="hour-error" id={id + '-error'}>{error}</p>}
  </div>;
}

function ScriptStep({ price, situation, onSelect }: {
  price: number; situation: Situation; onSelect: (situation: Situation) => void;
}) {
  const script = getClientScript(situation, hourlyFormat.format(price) + ' ₽');
  const [copy, setCopy] = useState<{ text: string; status: 'success' | 'manual' } | null>(null);
  const scriptRef = useRef<HTMLParagraphElement>(null);
  const prompt = scriptSituations.find(option => option.id === situation)?.prompt;
  const copyStatus = copy?.text === script ? copy.status : null;

  async function copyScript() {
    try {
      await navigator.clipboard.writeText(script);
      setCopy({ text: script, status: 'success' });
    } catch {
      const text = scriptRef.current;
      const selection = window.getSelection();
      if (text && selection) {
        const range = document.createRange();
        range.selectNodeContents(text);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setCopy({ text: script, status: 'manual' });
    }
  }

  return <>
    <section className="hour-script" aria-label="Реплики для разговора">
      <div className="hour-script-options" role="group" aria-label="Ситуация">
        {scriptSituations.map(option => <button type="button" key={option.id}
          aria-pressed={option.id === situation} onClick={() => {
            onSelect(option.id);
            setCopy(null);
          }}>{option.label}</button>)}
      </div>
      <div className="hour-dialogue" aria-live="polite">
        <div className="hour-client-message"><span>Клиент</span><p>{prompt}</p></div>
        <div className="hour-reply"><span>Твой ответ</span><p ref={scriptRef} className="hour-script-text">{script}</p></div>
      </div>
      <div className="hour-script-actions">
        <button type="button" className="hour-primary" onClick={copyScript}>Скопировать текст</button>
        <span className="hour-copy-status" role="status">{copyStatus === 'success' ? 'Скопировано' : copyStatus === 'manual' ? 'Текст выделен. Скопируй его вручную' : ''}</span>
      </div>
    </section>
    <section className="hour-next" aria-labelledby="hour-next-title">
      <div>
        <h2 id="hour-next-title">Как обосновать цену?</h2>
        <p>В программе Вики есть урок про КП и разговор с клиентом и отдельный разбор повышения чека</p>
      </div>
      <a className="hour-primary" href="../program/">Смотреть программу <span aria-hidden="true">→</span></a>
    </section>
  </>;
}

function CalculatorPage() {
  const [ownCalculation, setOwnCalculation] = useState(loadCalculation);
  const [ownQuote, setOwnQuote] = useState(loadQuote);
  const [sampleCalculation, setSampleCalculation] = useState(exampleCalculation);
  const [sampleQuote, setSampleQuote] = useState(exampleQuote);
  const [entry, setEntry] = useState(() => readEntry(history.state));
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [situation, setSituation] = useState<Situation>('call');

  const isExample = entry.example;
  const calculation = isExample ? sampleCalculation : ownCalculation;
  const quote = isExample ? sampleQuote : ownQuote;
  const pay = readAmount(calculation.pay, 'pay');
  const hours = readAmount(calculation.hours, 'hours');
  const hourlyResult = pay !== null && hours !== null && hours > 0
    ? { hourly: pay / hours, formula: amountFormat.format(pay) + ' ₽ ÷ ' + amountFormat.format(hours) + ' ч' }
    : null;
  const projectHours = readAmount(quote.hours, 'hours');
  const projectReady = projectHours !== null && projectHours > 0;
  const baseline = hourlyResult && projectReady ? Math.round(hourlyResult.hourly * projectHours) : null;
  const suggestedPrice = baseline !== null && baseline > 0 && baseline <= 999999999999 ? hourlyFormat.format(baseline) : '';
  const priceText = quote.price ?? suggestedPrice;
  const price = readAmount(priceText, 'pay');
  const readyPrice = price !== null && price > 0 ? price : null;
  const projectVisible = Boolean(hourlyResult && entry.step >= 1);
  const scriptsVisible = projectVisible && entry.step === 2 && projectReady && readyPrice !== null;
  const priceChange = baseline !== null && readyPrice !== null ? readyPrice - baseline : 0;

  useEffect(() => saveCalculation(ownCalculation), [ownCalculation]);
  useEffect(() => saveQuote(ownQuote), [ownQuote]);
  useEffect(() => {
    history.replaceState({ ...history.state, hourFlow: readEntry(history.state) }, '');
    const onPop = (event: PopStateEvent) => {
      const previous = readEntry(event.state);
      flushSync(() => {
        setEntry(previous);
        setTouched({});
      });
      requestAnimationFrame(() => focusSection(previous.step));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(step: Step, example = isExample) {
    if (step > entry.step || example !== isExample) {
      const next = { step, example };
      history.pushState({ ...history.state, hourFlow: next }, '');
      flushSync(() => {
        setEntry(next);
        if (example !== isExample) setTouched({});
      });
    }
    if (step > 0) focusSection(step, true);
  }

  function toggleExample() {
    if (!isExample) {
      setSampleCalculation(exampleCalculation);
      setSampleQuote(exampleQuote);
    }
    navigate(0, !isExample);
  }

  function updateCalculation(field: keyof Calculation, value: string) {
    const store = isExample ? setSampleCalculation : setOwnCalculation;
    store(previous => ({ ...previous, [field]: value }));
  }

  function updateQuote(patch: Partial<ProjectQuote>) {
    const store = isExample ? setSampleQuote : setOwnQuote;
    store(previous => ({ ...previous, ...patch }));
  }

  function touch(field: Field) {
    setTouched(previous => ({ ...previous, [field]: true }));
  }

  function formatCalculation(field: keyof Calculation) {
    touch(field);
    const value = readAmount(calculation[field], field);
    if (value !== null) updateCalculation(field, amountFormat.format(value));
  }

  function continueToScripts() {
    if (!projectReady || readyPrice === null) {
      flushSync(() => setTouched(previous => ({ ...previous, projectHours: true, projectPrice: true })));
      document.getElementById(projectReady ? 'project-price' : 'project-hours')?.focus();
      return;
    }
    navigate(2);
  }

  return <>
    <a className="skip-link" href="#calculator">К калькулятору</a>
    <header className="hour-header">
      <div className="hour-shell">
        <a className="hour-brand" href="../">Дорогой СММ</a>
      </div>
    </header>

    <main className="hour-shell hour-main" id="calculator" tabIndex={-1}>
      <div className="hour-heading">
        <h1 id="calculator-title" tabIndex={-1}>Сколько стоит час твоей работы?</h1>
        <p>Введи общую оплату и все часы работы за один месяц</p>
      </div>

      <div className="hour-start">
        <div className="hour-calculator">
          <section className="hour-fields" aria-label="Данные за месяц">
            <div className="hour-inputs">
              <AmountField id="income" label="Оплата за месяц" unit="₽" value={calculation.pay}
                onChange={value => updateCalculation('pay', value)} onBlur={() => formatCalculation('pay')}
                error={touched.pay && calculation.pay.trim() && pay === null ? 'Введи сумму в рублях' : undefined} />
              <AmountField id="hours" label="Часы за месяц" unit="ч" value={calculation.hours} describedBy="hours-hint"
                onChange={value => updateCalculation('hours', value)} onBlur={() => formatCalculation('hours')}
                error={touched.hours && calculation.hours.trim() && (hours === null || hours <= 0) ? 'Введи число часов больше нуля' : undefined} />
            </div>
            <p className="hour-hint" id="hours-hint">Учти переписку, созвоны и правки</p>
            <button className="hour-example" type="button" onClick={toggleExample}>
              {isExample ? 'К своим цифрам' : 'Показать пример'}
            </button>
          </section>
          <section className="hour-result" aria-labelledby="result-label">
            <h2 id="result-label">{isExample ? 'В этом примере' : 'За час работы'}</h2>
            <output className="hour-output" aria-labelledby="result-label">
              {hourlyResult ? hourlyFormat.format(hourlyResult.hourly) : '—'} <span>₽/ч</span>
            </output>
            <p>{hourlyResult?.formula ?? 'Оплата ÷ часы'}</p>
          </section>
        </div>

        {hourlyResult && <div className="hour-actions">
          <button className="hour-primary" type="button" aria-expanded={projectVisible} aria-controls="project"
            onClick={() => navigate(1)}>
            К цене проекта <span aria-hidden="true">↓</span>
          </button>
        </div>}
      </div>

      <section id="project" className="hour-followup" aria-labelledby="project-title" hidden={!projectVisible}>
        <header className="hour-section-heading">
          <h2 id="project-title" tabIndex={-1}>Сколько назвать за проект?</h2>
          <p>Оцени время на проект. Цена подставится по твоей текущей оплате</p>
        </header>
        <div className="hour-calculator hour-project">
          <section className="hour-fields" aria-label="Часы на новый проект">
            <AmountField id="project-hours" label="Часы на проект" unit="ч" value={quote.hours} placeholder="20"
              onChange={value => updateQuote({ hours: value })} onBlur={() => touch('projectHours')}
              error={touched.projectHours && !projectReady ? 'Введи число часов больше нуля' : undefined} />
            <p className="hour-hint">Включи работу, общение и правки</p>
          </section>
          <section className="hour-result hour-project-result" aria-label="Цена для клиента">
            <AmountField id="project-price" label="Цена для клиента" unit="₽" value={priceText} describedBy="price-hint"
              onChange={value => updateQuote({ price: value })} onBlur={() => {
                touch('projectPrice');
                if (quote.price !== null && readyPrice !== null) updateQuote({ price: hourlyFormat.format(readyPrice) });
              }}
              error={touched.projectPrice && projectReady && readyPrice === null ? 'Введи цену больше 0 ₽' : undefined} />
            <p id="price-hint">{baseline === null
              ? 'Укажи часы, и цена подставится'
              : priceChange ? 'По текущей оплате ' + hourlyFormat.format(baseline) + ' ₽'
                : suggestedPrice ? 'Сумму можно изменить' : 'Введи цену, которую хочешь назвать'}</p>
            {priceChange !== 0 && <p className="hour-price-change" aria-live="polite">
              {priceChange > 0 ? '+' : '−'}{hourlyFormat.format(Math.abs(priceChange))} ₽ за тот же объём
            </p>}
          </section>
        </div>
        <div className="hour-actions">
          <button className="hour-primary" type="button" aria-expanded={scriptsVisible} aria-controls="scripts"
            onClick={continueToScripts}>
            Что сказать клиенту <span aria-hidden="true">↓</span>
          </button>
        </div>
      </section>

      <section id="scripts" className="hour-followup" aria-labelledby="scripts-title" hidden={!scriptsVisible}>
        <header className="hour-section-heading">
          <h2 id="scripts-title" tabIndex={-1}>Разговор о цене</h2>
        </header>
        {scriptsVisible && <ScriptStep price={readyPrice} situation={situation} onSelect={setSituation} />}
      </section>
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<CalculatorPage />);
