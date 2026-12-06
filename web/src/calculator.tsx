import { useState, type ChangeEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Calculator as CalculatorIcon, Check, ChevronDown, ClipboardCopy } from 'lucide-react';
import '@fontsource-variable/manrope';
import './style.css';
import './calculator.css';
import { courseLessons, lesson, marketPrices, painPoints, scopeNotes, services } from './calculator-data';

const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
const hoursFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const formatMoney = (value: number) => money.format(Math.ceil(value));
const formatHours = (value: number) => hoursFormat.format(value) + ' ч';

type ServiceId = (typeof services)[number]['id'];
type PainId = (typeof painPoints)[number]['id'];
type Work = Record<ServiceId, { selected: boolean; hours: string }>;

const initialWork = Object.fromEntries(
  services.map(({ id, defaultSelected, hours }) => [id, { selected: defaultSelected, hours: String(hours) }]),
) as Work;

const mainFields = {
  income: { label: 'Желаемый доход в месяц, ₽', help: 'До налогов и без расходов на конкретный проект.', min: 1, max: 10_000_000, step: 1 },
  capacity: { label: 'Оплачиваемые часы в месяц', help: 'Время, которое можешь продать клиентам. Отними админку, обучение и поиск проектов.', min: 1, max: 744, step: 1 },
  expenses: { label: 'Расходы на проект, ₽', help: 'Например, подрядчики и платные сервисы за месяц. Если их нет, оставь 0.', min: 0, max: 10_000_000, step: 1 },
  reserve: { label: 'Запас на непредвиденные задачи, %', help: 'Применяется к стоимости работы. Можно поставить 0.', min: 0, max: 100, step: 1 },
};
const serviceHours = { min: 0.5, max: 744, step: 0.5 };

function parseAmount(value: string, { min, max, step }: { min: number; max: number; step: number }) {
  const normalized = value.replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const amount = Number(normalized);
  return amount >= min && amount <= max && Number.isInteger(amount / step) ? amount : null;
}

function NumericField({ id, label, help, value, onChange, min, max, step, compact = false }: {
  id: string;
  label: string;
  help?: string;
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
  step: number;
  compact?: boolean;
}) {
  const invalid = parseAmount(value, { min, max, step }) === null;

  function update(event: ChangeEvent<HTMLInputElement>) {
    onChange(event.target.value);
  }

  return (
    <div className={compact ? 'calc-field calc-field-compact' : 'calc-field'}>
      <label htmlFor={id} className={compact ? 'sr-only' : undefined}>{label}</label>
      {help && <p id={id + '-help'}>{help}</p>}
      <div className="calc-input">
        <input id={id} type="text" inputMode={step === 1 ? 'numeric' : 'decimal'} maxLength={12} value={value}
          onChange={update} aria-invalid={invalid || undefined}
          aria-describedby={[help && id + '-help', invalid && id + '-error'].filter(Boolean).join(' ') || undefined} />
        {compact && <span aria-hidden="true">ч</span>}
      </div>
      {invalid && <p id={id + '-error'} className="calc-field-error">
        От {hoursFormat.format(min)} до {hoursFormat.format(max)}{step !== 1 && ' с шагом 0,5'}.
      </p>}
    </div>
  );
}

function CalculatorPage() {
  const [inputs, setInputs] = useState({ income: '100000', capacity: '80', expenses: '0', reserve: '15' });
  const [work, setWork] = useState(initialWork);
  const [pain, setPain] = useState<PainId | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');

  const income = parseAmount(inputs.income, mainFields.income);
  const capacity = parseAmount(inputs.capacity, mainFields.capacity);
  const expenses = parseAmount(inputs.expenses, mainFields.expenses);
  const reserve = parseAmount(inputs.reserve, mainFields.reserve);
  const rate = income !== null && capacity !== null ? income / capacity : null;
  const selected = services.filter(({ id }) => work[id].selected).map(service => ({
    ...service, hours: parseAmount(work[service.id].hours, serviceHours),
  }));
  const hours = selected.every(item => item.hours !== null) ? selected.reduce((sum, item) => sum + (item.hours ?? 0), 0) : null;
  const labor = rate !== null && hours !== null && hours > 0 ? Math.ceil(rate * hours) : null;
  const contingency = labor !== null && reserve !== null ? Math.ceil(labor * reserve / 100) : null;
  const estimate = labor !== null && expenses !== null && contingency !== null ? {
    labor,
    minimum: labor + expenses,
    target: labor + expenses + contingency,
  } : null;
  const suggestion = painPoints.find(point => point.id === pain);
  const proposedPrice = estimate === null ? '[стоимость]' : formatMoney(estimate.target);
  const clientMessage = `Стоимость ведения — ${proposedPrice} в месяц. В эту сумму входят [задачи и объём]. По итогам месяца пришлю отчёт по [показателям] и план на следующий месяц. Дополнительные задачи сначала согласуем и оценим отдельно.`;

  function changeInput(key: keyof typeof mainFields, value: string) {
    setInputs(previous => ({ ...previous, [key]: value }));
    setCopyState('idle');
  }

  function changeService(id: ServiceId, changes: Partial<Work[ServiceId]>) {
    setWork(previous => ({ ...previous, [id]: { ...previous[id], ...changes } }));
    setCopyState('idle');
  }

  async function copyEstimate() {
    if (estimate === null) return;
    const text = [
      'Смета на СММ за месяц',
      ...selected.map(item => `• ${item.title} — ${formatHours(item.hours ?? 0)}`),
      `Объём работы — ${formatHours(hours ?? 0)}`,
      `Работа — ${formatMoney(estimate.labor)}`,
      `Расходы — ${formatMoney(expenses ?? 0)}`,
      `Запас — ${formatMoney(estimate.target - estimate.minimum)}`,
      `Цена пакета — ${formatMoney(estimate.target)}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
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
          <a href="#cheatsheet">Шпаргалка</a>
          <a href="#lesson">Видеоурок</a>
        </nav>
      </header>
      <main className="shell calc-main">
        <div className="calc-hero">
          <h1 className="display-heading">Сколько стоят твои СММ-услуги?</h1>
          <p>Собери услуги в пакет и посчитай чек по своим часам, расходам и желаемому доходу.</p>
          <a className="button button-cream" href="#calculator">Рассчитать стоимость</a>
        </div>
        <section id="calculator" className="calc-layout" aria-label="Калькулятор стоимости">
          <a className="calc-mobile-result" href="#estimate">
            <span>К расчёту</span>
            <strong>{estimate === null ? '—' : formatMoney(estimate.target)}</strong>
          </a>
          <div className="calc-workbench">
            <div className="calc-inputs">
              <h2>Твои вводные</h2>
              <p className="calc-panel-intro">В полях стоит пример. Подставь свои цифры, чтобы посчитать проект.</p>
              <div className="calc-fields">
                {(Object.keys(mainFields) as Array<keyof typeof mainFields>).map(key => (
                  <NumericField key={key} id={'calc-' + key} {...mainFields[key]} value={inputs[key]}
                    onChange={value => changeInput(key, value)} />
                ))}
              </div>
            </div>

            <fieldset className="calc-services" aria-describedby="services-help">
              <legend>Что входит в пакет</legend>
              <p className="calc-panel-intro" id="services-help">Выбери задачи и поправь часы на месяц. Разовую работу добавь в смету того месяца, когда будешь её делать.</p>
              {services.map(({ id, title, scope }) => {
                const service = work[id];
                const serviceTime = service.selected ? parseAmount(service.hours, serviceHours) : null;
                return (
                  <div className={service.selected ? 'calc-service is-selected' : 'calc-service'} key={id}>
                    <label className="calc-service-label">
                      <input type="checkbox" checked={service.selected}
                        onChange={event => changeService(id, { selected: event.target.checked })} />
                      <span><strong>{title}</strong><span className="calc-service-scope">{scope}</span></span>
                    </label>
                    {service.selected && <div className="calc-service-amount">
                      <NumericField compact id={'hours-' + id} label={title + ' — часов в месяц'} value={service.hours} {...serviceHours}
                        onChange={value => changeService(id, { hours: value })} />
                      {rate !== null && serviceTime !== null && <span>{formatMoney(rate * serviceTime)}</span>}
                    </div>}
                  </div>
                );
              })}
            </fieldset>
          </div>

          <aside id="estimate" className="calc-result" aria-labelledby="estimate-heading" tabIndex={-1}>
            <div className="calc-result-heading"><CalculatorIcon size={21} aria-hidden="true" /><h2 id="estimate-heading">Твой расчёт</h2></div>
            <div aria-live="polite" aria-atomic="true">
              {estimate === null
                ? <p className="calc-result-empty">{selected.length === 0 ? 'Выбери хотя бы одну услугу для расчёта.' : 'Проверь цифры в отмеченных полях.'}</p>
                : <>
                  <p className="calc-result-label">Ориентир для предложения</p>
                  <p className="calc-total">{formatMoney(estimate.target)} <span>за месяц</span></p>
                  <dl className="calc-breakdown">
                    <div><dt>Минимальный чек</dt><dd>{formatMoney(estimate.minimum)}</dd></div>
                    <div><dt>Ставка за час</dt><dd>{formatMoney(rate ?? 0)}</dd></div>
                    <div><dt>Загрузка на проект</dt><dd>{formatHours(hours ?? 0)}</dd></div>
                    <div><dt>Расходы</dt><dd>{formatMoney(expenses ?? 0)}</dd></div>
                    <div><dt>Запас к стоимости работы</dt><dd>{formatMoney(estimate.target - estimate.minimum)}</dd></div>
                  </dl>
                  {hours !== null && capacity !== null && hours > capacity &&
                    <p className="calc-capacity" role="status">Проект занимает {formatHours(hours)}. У тебя запланировано {formatHours(capacity)} оплачиваемого времени в месяц.</p>}
                </>}
            </div>
            <details className="calc-formula">
              <summary>Как считается цена <ChevronDown size={18} aria-hidden="true" /></summary>
              <p>Ставка — желаемый доход, делённый на оплачиваемые часы. Минимум — ставка × часы проекта + расходы. К стоимости работы прибавляется выбранный запас. Это расчёт по твоим вводным, а рыночные цены зависят от проекта и клиента.</p>
            </details>
            <button type="button" className="button calc-copy" disabled={estimate === null} onClick={copyEstimate}>
              {copyState === 'copied' ? <Check size={17} aria-hidden="true" /> : <ClipboardCopy size={17} aria-hidden="true" />}
              {copyState === 'copied' ? 'Смета скопирована' : 'Копировать смету'}
            </button>
            {copyState === 'error' && <p role="status" className="calc-copy-error">Буфер обмена недоступен. Можно выделить и скопировать цифры из расчёта.</p>}
            <div className="calc-result-links">
              <a href="#client-message">Как назвать цену клиенту</a>
              <a href="#market">Сравнить с открытыми прайсами</a>
            </div>
          </aside>
        </section>

        <section id="cheatsheet" className="calc-cheatsheet" aria-labelledby="cheatsheet-title">
          <h2 id="cheatsheet-title">Шпаргалка к смете</h2>
          <ul>{scopeNotes.map(note => <li key={note}><Check size={20} aria-hidden="true" />{note}</li>)}</ul>
          <div className="calc-client-message" id="client-message">
            <h3>Что написать клиенту</h3>
            <blockquote>{clientMessage}</blockquote>
            <p>Подставь согласованный объём и показатели. Например, восемь постов, четыре коротких ролика, охваты и обращения.</p>
          </div>
        </section>

        <section id="market" className="calc-market" aria-labelledby="market-title">
          <h2 id="market-title">Сколько стоит СММ по открытым прайсам</h2>
          <p>Примеры для России, проверены в декабре 2026 года. У каждого предложения свой объём. Сравнивай одинаковые задачи, количество площадок и период работы.</p>
          <ul className="calc-market-list">
            {marketPrices.map(item => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <strong className="calc-market-price">{item.price}</strong>
                <p>{item.scope}</p>
                <a href={item.url} target="_blank" rel="noreferrer">{item.source} · источник цены</a>
              </li>
            ))}
          </ul>
        </section>

        <section id="course" className="calc-course" aria-labelledby="course-title">
          <p className="kicker">Мини-курс «Дорогой СММ»</p>
          <h2 id="course-title">Что делать с этой цифрой дальше</h2>
          <p>За 7 дней применишь расчёт на своём проекте и соберёшь материалы, с которыми можно уверенно назвать клиенту цену.</p>
          <ol className="calc-course-materials">
            {courseLessons.map(({ title, outcome }, index) => (
              <li key={title}><span className="calc-course-lesson">Урок {index + 1}</span><strong>{title}</strong><p>{outcome}</p></li>
            ))}
          </ol>
          <p>Плюс практикум по упаковке кейса и рабочие шаблоны КП, отчёта и брифа.</p>
          <div className="calc-course-actions">
            <a className="button button-cream" href="../#tariffs">Выбрать формат обучения</a>
            <a className="text-link" href="../#program">Посмотреть программу курса</a>
          </div>
        </section>

        <section id="lesson" className="calc-lesson" aria-labelledby="lesson-title">
          <div>
            <p className="kicker">Бесплатный видеоурок</p>
            <h2 id="lesson-title">{lesson.title}</h2>
            <p className="calc-lesson-intro">Как объяснить клиенту стоимость работы и показать её ценность.</p>
          </div>
          <div>
            <fieldset className="calc-pains">
              <legend>Что сейчас сложнее всего?</legend>
              <p>Выбери, если хочешь понять, с чего начать.</p>
              <div className="calc-pain-options">
                {painPoints.map(point => (
                  <label key={point.id}>
                    <input type="radio" name="pain" value={point.id} checked={pain === point.id} onChange={() => setPain(point.id)} />
                    {point.label}
                  </label>
                ))}
              </div>
            </fieldset>
            {suggestion && <p className="calc-suggestion" role="status">{suggestion.hint}</p>}
            {lesson.botUrl ? <a className="button button-cream" href={lesson.botUrl}>Получить урок в Telegram</a>
              : <p className="calc-lesson-status">Ссылка на видео в Telegram появится здесь. <a href="#client-message">Открыть бесплатный шаблон сообщения клиенту</a></p>}
          </div>
        </section>
      </main>
      <footer className="shell calc-footer"><a href="../">Дорогой СММ</a><a href="../#program">Программа мини-курса</a></footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<CalculatorPage />);
