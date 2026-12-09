import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import './style.css';
import './calculator.css';
import {
  amountFormat, exampleCalculation, hourlyFormat, loadCalculation, readAmount,
  saveCalculation, type Calculation,
} from './calculator-model';

function CalculatorPage() {
  const [ownCalculation, setOwnCalculation] = useState(loadCalculation);
  const [example, setExample] = useState<Calculation | null>(null);
  const [touched, setTouched] = useState<Partial<Record<keyof Calculation, boolean>>>({});
  const calculation = example ?? ownCalculation;
  const pay = readAmount(calculation.pay, 'pay');
  const hours = readAmount(calculation.hours, 'hours');
  const result = pay !== null && hours !== null && hours > 0
    ? { hourly: pay / hours, formula: amountFormat.format(pay) + ' ₽ ÷ ' + amountFormat.format(hours) + ' ч' }
    : null;
  const payError = touched.pay && calculation.pay.trim() !== '' && pay === null;
  const hoursError = touched.hours && calculation.hours.trim() !== '' && (hours === null || hours <= 0);

  useEffect(() => saveCalculation(ownCalculation), [ownCalculation]);

  function update(field: keyof Calculation, value: string) {
    const next = { ...calculation, [field]: value };
    if (example) setExample(next);
    else setOwnCalculation(next);
  }

  function formatField(field: keyof Calculation) {
    setTouched(previous => ({ ...previous, [field]: true }));
    const value = readAmount(calculation[field], field);
    if (value !== null) update(field, amountFormat.format(value));
  }

  function toggleExample() {
    setExample(example ? null : exampleCalculation);
    setTouched({});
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
        <h1>Сколько стоит час твоей работы?</h1>
        <p>Введи общую оплату и все часы работы за один месяц</p>
      </div>

      <div className="hour-calculator">
        <section className="hour-fields" aria-label="Данные за месяц">
          <div className="hour-inputs">
            <div>
              <label htmlFor="income">Оплата за месяц</label>
              <div className="hour-field">
                <input id="income" type="text" inputMode="numeric" maxLength={20} aria-label="Оплата за месяц в рублях"
                  value={calculation.pay} onChange={event => update('pay', event.target.value)}
                  onBlur={() => formatField('pay')} aria-invalid={payError || undefined}
                  aria-describedby={payError ? 'income-error' : undefined} />
                <span aria-hidden="true">₽</span>
              </div>
              {payError && <p className="hour-error" id="income-error">Введи сумму в рублях</p>}
            </div>
            <div>
              <label htmlFor="hours">Часы за месяц</label>
              <div className="hour-field">
                <input id="hours" type="text" inputMode="decimal" maxLength={14}
                  value={calculation.hours} onChange={event => update('hours', event.target.value)}
                  onBlur={() => formatField('hours')} aria-invalid={hoursError || undefined}
                  aria-describedby={hoursError ? 'hours-error hours-hint' : 'hours-hint'} />
                <span aria-hidden="true">ч</span>
              </div>
              {hoursError && <p className="hour-error" id="hours-error">Введи число часов больше нуля</p>}
            </div>
          </div>
          <p className="hour-hint" id="hours-hint">Учти переписку, созвоны и правки</p>
          <button className="hour-example" type="button" onClick={toggleExample}>
            {example ? 'К своим цифрам' : 'Показать пример'}
          </button>
        </section>

        <section className="hour-result" aria-labelledby="result-label">
          <h2 id="result-label">{example ? 'В этом примере' : 'За час работы'}</h2>
          <output className="hour-output" aria-labelledby="result-label">
            {result ? hourlyFormat.format(result.hourly) : '—'} <span>₽/ч</span>
          </output>
          <p>{result?.formula ?? 'Оплата ÷ часы'}</p>
        </section>
      </div>

      {result && <section className="hour-next" aria-labelledby="hour-next-title">
        <div>
          <h2 id="hour-next-title">Что делать с этой цифрой?</h2>
          <p>{result.hourly > 0
            ? 'Умножь эту цифру на часы нового проекта с учётом правок. Так узнаешь цену при той же оплате за час'
            : 'Если работа была бесплатной, возьми для расчёта оплату и часы другого проекта'}</p>
          <p>На мини-курсе Вика показывает, как посчитать новый чек и обсудить его с клиентом</p>
        </div>
        <a className="hour-next-link" href="../program/">Смотреть программу <span aria-hidden="true">→</span></a>
      </section>}
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<CalculatorPage />);
