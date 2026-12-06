import { useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, Check, ChevronDown, ClipboardCopy } from 'lucide-react';
import '@fontsource-variable/manrope';
import './style.css';
import './calculator.css';
import { benchmarkSources, courseLessons, experienceLevels, lesson, marketPrices, packages, painPoints } from './calculator-data';

const numbers = new Intl.NumberFormat('ru-RU');
const rubles = (value: number) => numbers.format(value) + ' ₽';
const rubleRange = (low: number, high: number) => numbers.format(low) + '–' + rubles(high);

type ExperienceId = (typeof experienceLevels)[number]['id'];
type PackageId = (typeof packages)[number]['id'];
type PainId = (typeof painPoints)[number]['id'];

function readPrice(value: string) {
  const digits = value.replace(/\s/g, '');
  return /^\d{1,7}$/.test(digits) && Number(digits) > 0 ? Number(digits) : null;
}

function CalculatorPage() {
  const [experience, setExperience] = useState<ExperienceId | null>(null);
  const [packageId, setPackageId] = useState<PackageId | null>(null);
  const [clients, setClients] = useState(1);
  const [currentPrice, setCurrentPrice] = useState('');
  const [hasCalculated, setHasCalculated] = useState(false);
  const [pain, setPain] = useState<PainId | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const result = useRef<HTMLElement>(null);
  const method = useRef<HTMLDetailsElement>(null);

  const scope = packages.find(option => option.id === packageId);
  const current = readPrice(currentPrice);
  const invalidPrice = currentPrice.trim() !== '' && current === null;
  const range = scope && experience ? scope.ranges[experience] : null;
  const estimate = hasCalculated && range && !invalidPrice ? range : null;
  const suggestion = painPoints.find(point => point.id === pain);

  function showEstimate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!range || invalidPrice) return;
    setHasCalculated(true);
    requestAnimationFrame(() => {
      result.current?.focus({ preventScroll: true });
      result.current?.scrollIntoView({ block: 'start' });
    });
  }

  const [low, high] = estimate ?? [0, 0];
  const projectsInScenario = Math.max(clients, 1);
  const suggestionPrice = Math.max(low, current ?? 0);
  const clientMessage = `Ведение стоит ${rubles(suggestionPrice)} в месяц. В пакет входят [задачи и объём]. В конце месяца покажу, что изменилось по [показателям]. Дополнительные задачи согласуем отдельно.`;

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
          <h1 className="display-heading">Сколько стоят твои услуги?</h1>
          <p>Узнай, сколько брать за СММ-проект и сколько это даст в месяц.</p>
        </div>

        <form id="calculator" className="calc-form" onSubmit={showEstimate} onChange={() => setCopyState('idle')}>
          <div className="calc-choices">
            <fieldset>
              <legend>Какой у тебя опыт?</legend>
              <div className="calc-options">
                {experienceLevels.map(option => (
                  <label key={option.id}>
                    <input type="radio" name="experience" value={option.id} checked={experience === option.id}
                      required onChange={() => setExperience(option.id)} />
                    <span><strong>{option.title}</strong><small>{option.description}</small></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Что ты делаешь для клиента?</legend>
              <div className="calc-options">
                {packages.map(option => (
                  <label key={option.id}>
                    <input type="radio" name="package" value={option.id} checked={packageId === option.id}
                      required onChange={() => setPackageId(option.id)} />
                    <span><strong>{option.title}</strong><small>{option.description}</small></span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="calc-facts">
            <div>
              <label htmlFor="calc-clients">Проектов сейчас</label>
              <select id="calc-clients" value={clients} onChange={event => setClients(Number(event.target.value))}>
                <option value={0}>Пока ни одного</option>
                {Array.from({ length: 12 }, (_, index) => index + 1).map(count => <option key={count} value={count}>{count}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="calc-current">Текущий чек за проект</label>
              <input id="calc-current" type="text" inputMode="numeric" placeholder="₽ · по желанию" maxLength={10}
                value={currentPrice} onChange={event => setCurrentPrice(event.target.value)}
                aria-invalid={invalidPrice || undefined} aria-describedby={invalidPrice ? 'current-error' : undefined} />
              {invalidPrice && <p id="current-error" className="calc-error">Введи сумму от 1 до 9 999 999 ₽ или оставь поле пустым.</p>}
            </div>
          </div>
          <button type="submit" className="button calc-submit">Показать мой ориентир <ArrowDown size={18} aria-hidden="true" /></button>
        </form>

        {estimate && <>
          <section id="estimate" className="calc-result" aria-labelledby="estimate-heading" ref={result} tabIndex={-1}>
            <h2 id="estimate-heading">Твой ориентир</h2>
            <div className="calc-result-grid" aria-live="polite">
              <div><p>За проект в месяц</p><strong>{rubleRange(low, high)}</strong></div>
              <div><p>{clients === 0 ? 'В месяц с первым клиентом' : 'В месяц при твоей загрузке'}</p><strong>{rubleRange(low * projectsInScenario, high * projectsInScenario)}</strong></div>
            </div>
            <p className="calc-result-note">До налогов и расходов, если проекты сопоставимы по объёму. Рекламный бюджет считается отдельно.</p>
            {current !== null && <p className="calc-comparison" role="status">
              {current < low
                ? <>Твой чек {rubles(current)}. Это на <strong>{rubles(low - current)} ниже</strong> нижней границы. Попробуй предложить новый чек следующему клиенту.</>
                : current <= high
                  ? <>Твой чек {rubles(current)} внутри вилки. Если задач стало больше или появились результаты в цифрах, это повод пересмотреть цену.</>
                  : <>Твой чек {rubles(current)} выше этой вилки. Если такой объём устраивает клиента и тебе выгоден, сохрани цену.</>}
            </p>}
            <a className="button button-cream calc-result-action" href="#cheatsheet">Как назвать новую цену <ArrowRight size={18} aria-hidden="true" /></a>
            <a className="calc-source-link" href="#method" onClick={() => { if (method.current) method.current.open = true; }}>Откуда взялись цифры</a>
          </section>

          <section id="cheatsheet" className="calc-guide" aria-labelledby="guide-title">
            <h2 id="guide-title">Как поставить новый чек</h2>
            <ol>
              <li>Запиши, что входит в пакет. Укажи площадки, объём контента и число правок.</li>
              <li>Новому клиенту предложи пакет от <strong>{rubles(suggestionPrice)}</strong>. Действующему покажи, что изменилось в задачах и результатах, и согласуй дату перехода.</li>
              <li>Если бюджет меньше, сократи объём работ. Съёмки, выезды и допработы оцени отдельно.</li>
            </ol>
            <blockquote>{clientMessage}</blockquote>
            <button type="button" className="button button-cream" onClick={copyMessage}>
              {copyState === 'copied' ? <Check size={17} aria-hidden="true" /> : <ClipboardCopy size={17} aria-hidden="true" />}
              {copyState === 'copied' ? 'Сообщение скопировано' : 'Скопировать шаблон'}
            </button>
            {copyState === 'error' && <p role="status">Выдели и скопируй текст сообщения вручную.</p>}
            <a className="text-link calc-guide-next" href="#lesson">Разобраться, как продавать дороже <ArrowDown size={16} aria-hidden="true" /></a>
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
          <summary>Как рассчитана вилка и где сверить цены <ChevronDown size={18} aria-hidden="true" /></summary>
          <p>Вилка за проект — оценка для России по открытым прайсам и обзорам, сверенным в декабре 2026 года. Мы сопоставили диапазоны по объёму задач и уровню опыта. Месячный ориентир — цена проекта, умноженная на число сопоставимых клиентов. Для первого проекта показан сценарий с одним клиентом.</p>
          <ul>
            {benchmarkSources.map(source => <li key={source.title}>{source.summary} <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}
          </ul>
          <h3>Отдельные предложения в открытых прайсах</h3>
          <ul>
            {marketPrices.map(item => <li key={item.title}><strong>{item.title} · {item.price}</strong><p>{item.scope} <a href={item.url} target="_blank" rel="noreferrer">{item.source}</a></p></li>)}
          </ul>
        </details>
      </main>
      <footer className="shell calc-footer"><a href="../">Дорогой СММ</a><a href="../#program">Программа мини-курса</a></footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<CalculatorPage />);
