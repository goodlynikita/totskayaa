import { createRoot } from 'react-dom/client';
import { MotionConfig, motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue, type Variants } from 'framer-motion';
import { Check, ChevronDown, CircleHelp, ClipboardList, FileText, Layers3, MessageCircle, Pause, Play } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { config, copy } from './content';
import '@fontsource-variable/manrope';
import heroSculpture from './assets/hero-sculpture.webp';
import './style.css';

const sectionSequence: Variants = {
  visible: { transition: { staggerChildren: 0.11 } },
};

const sectionItem: Variants = {
  hidden: { opacity: 0.35, y: 25 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: 'easeOut' } },
};

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const light = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={light ? false : { opacity: 0.45, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: light ? 0 : 0.52, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="checklist">
      {items.map((item) => <li key={item}><Check aria-hidden="true" size={19} /><span>{item}</span></li>)}
    </ul>
  );
}

type Media = NonNullable<typeof config.media.priceList>;

function Illustration({ media, className }: { media: Media; className: string }) {
  return (
    <figure className={className}>
      <img src={media.src} alt={media.alt} loading="lazy" />
      {media.transcript && <figcaption>{media.transcript}</figcaption>}
    </figure>
  );
}

function HeroScene({ title, offer, light }: { title: string; offer: string; light: boolean | null }) {
  const x = useSpring(0, { stiffness: 85, damping: 20 });
  const y = useSpring(0, { stiffness: 85, damping: 20 });
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-frame shell"
        onPointerMove={(event) => {
          if (light || event.pointerType !== 'mouse') return;
          const bounds = event.currentTarget.getBoundingClientRect();
          x.set((event.clientX - bounds.left - bounds.width / 2) * 0.065);
          y.set((event.clientY - bounds.top - bounds.height / 2) * 0.065);
        }}
        onPointerLeave={() => { x.set(0); y.set(0); }}>
        <h1 id="hero-title" className="hero-title" aria-label={title + '. ' + offer}>
          {[title, offer].map((line, index) => (
            <span className="hero-reveal" key={line} aria-hidden="true">
              <motion.span className={index === 0 ? 'hero-line' : 'hero-offer'}
                initial={light ? false : { opacity: 0, y: '92%' }} animate={{ opacity: 1, y: '0%' }}
                transition={{ delay: light ? 0 : 0.1 + index * 0.14, duration: light ? 0 : 0.78, ease: [0.2, 0.75, 0.24, 1] }}>
                {line}
              </motion.span>
            </span>
          ))}
        </h1>
        <motion.div className="hero-art" initial={light ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }} transition={{ delay: light ? 0 : 0.38, duration: light ? 0 : 0.85 }}>
          <motion.div className="hero-magnet" style={{ x, y }}>
            {config.media.portrait ? <Illustration media={config.media.portrait} className="hero-portrait" /> :
              <motion.img className="hero-sculpture" src={heroSculpture} alt="" fetchPriority="high"
                initial={light ? false : { y: 35, rotate: -12, scale: 0.88 }}
                animate={light ? { y: 0, rotate: 0, scale: 1 } : { y: [35, -22, 14, 0], rotate: [-12, 5, -3, 0], scale: [0.88, 1.03, 0.98, 1] }}
                transition={{ duration: light ? 0 : 4.1, times: [0, 0.32, 0.66, 1], ease: 'easeInOut' }} />}
          </motion.div>
        </motion.div>
        <div className="hero-copy">
          <motion.div className="hero-context" initial={light ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: light ? 0 : 0.28 }}>
            <p className="hero-intro">{copy.hero.subtitle}</p>
            <p className="hero-author">{copy.hero.author}</p>
          </motion.div>
          <motion.div className="hero-actions" initial={light ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: light ? 0 : 0.45 }}>
            <p className="hero-facts"><span>{copy.hero.duration}</span><span>{copy.hero.format}</span></p>
            <a className="button button-cream" href="#tariffs">Выбрать формат</a>
            <a className="text-link" href="#program">Посмотреть программу</a>
          </motion.div>
        </div>
      </div>
      <CourseMarquee light={light} />
    </section>
  );
}

function CourseMarquee({ light }: { light: boolean | null }) {
  const [paused, setPaused] = useState(false);
  const rows = [copy.materials.slice(0, 4), copy.materials.slice(4)];

  return (
    <div className="marquee" data-paused={paused} data-reduced={Boolean(light)}>
      {!light && <div className="shell marquee-controls">
        <button type="button" aria-controls="material-tracks" aria-label={paused ? 'Продолжить движение лент' : 'Приостановить движение лент'} onClick={() => setPaused(!paused)}>
          {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          <span>{paused ? 'Продолжить' : 'Пауза'}</span>
        </button>
      </div>}
      <div className="marquee-rows" id="material-tracks">
        {rows.map((row, rowIndex) => (
          <div className="marquee-track" key={rowIndex}>
            {Array.from({ length: light ? 1 : 2 }, (_, group) => (
              <ul className="marquee-group" key={group} aria-hidden={group > 0 || undefined}>
                {row.map(({ title, points }) => <li className="marquee-tile" key={title}>
                  <strong>{title}</strong><span>{points.join(' · ')}</span>
                </li>)}
              </ul>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function ScrollLetter({ letter, position, progress }: { letter: string; position: number; progress: MotionValue<number> }) {
  const opacity = useTransform(progress, [Math.max(0, position - 0.15), Math.min(1, position + 0.05)], [0.42, 1]);
  return <motion.span style={{ opacity }}>{letter}</motion.span>;
}

function ScrollLine({ text, light }: { text: string; light: boolean | null }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.95', 'end 0.35'] });
  if (light) return <p ref={ref}>{text}</p>;

  const words = text.split(' ');
  let offset = 0;
  return (
    <p ref={ref}>
      <span className="sr-only">{text}</span>
      {words.map((word, wordIndex) => {
        const start = offset;
        offset += word.length + 1;
        return (
          <span key={wordIndex} aria-hidden="true">
            <span className="scroll-word">{Array.from(word, (letter, letterIndex) => <ScrollLetter key={letterIndex} letter={letter} position={(start + letterIndex) / text.length} progress={scrollYProgress} />)}</span>
            {wordIndex < words.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </p>
  );
}

function ResultCard({ title, points, result, media, index, progress, light }: {
  title: string;
  points: string[];
  result: string;
  media: Media | null;
  index: number;
  progress: MotionValue<number>;
  light: boolean | null;
}) {
  const start = index / copy.results.length;
  const scale = useTransform(progress, [start, 1], [1, 1 - (copy.results.length - 1 - index) * 0.032]);
  return (
    <motion.li className="result-card" style={{ top: 26 + index * 14, scale: light ? 1 : scale, zIndex: index + 1 }}>
      <div className="result-card-title">
        <span className="result-card-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <div><h3>{title}</h3><p>{result}</p></div>
      </div>
      {media ? <Illustration media={media} className="media" /> : <Checklist items={points} />}
    </motion.li>
  );
}

function CourseResults({ light }: { light: boolean | null }) {
  const stack = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: stack, offset: ['start end', 'end start'] });
  const media = [null, config.media.priceList, config.media.proposal, config.media.report, null];
  return (
    <section id="results" tabIndex={-1} className="section results" aria-labelledby="results-title">
      <div className="shell">
        <Reveal><h2 className="display-heading" id="results-title">Что будет на руках</h2></Reveal>
        <ol ref={stack} className="result-list" data-reduced={light ? 'true' : 'false'}>
          {copy.results.map((result, index) => <ResultCard key={result} {...copy.materials[index]} result={result} media={media[index]} index={index} progress={scrollYProgress} light={light} />)}
        </ol>
      </div>
    </section>
  );
}

function App() {
  const light = useReducedMotion();
  const formatIcons = [Play, ClipboardList, MessageCircle, CircleHelp];
  const bonusIcons = [FileText, Layers3, ClipboardList];
  const priceFormatter = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
  const footer = config.footer;

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#main">К содержанию</a>
      <header className="header">
        <motion.nav className="shell header-inner" aria-label="Навигация по сайту"
          initial={light ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: light ? 0 : 0.55 }}>
          <a href="#program">Программа</a>
          <a href="#tariffs">Тарифы</a>
          <a href="#about">Об авторе</a>
          <a href="#results">Результаты</a>
        </motion.nav>
      </header>

      <main id="main" tabIndex={-1}>
        <HeroScene title={copy.hero.title} offer={copy.hero.offer} light={light} />

        <section className="section audience" aria-labelledby="audience-title">
          <Reveal className="shell split">
            <h2 id="audience-title">Для кого эта программа</h2>
            <ul className="audience-list">
              {copy.audience.map((text) => {
                const separator = text.indexOf(':');
                return <li key={text}><p><strong>{text.slice(0, separator)}</strong>{text.slice(separator)}</p></li>;
              })}
            </ul>
          </Reveal>
        </section>

        <section className="section reasons" aria-labelledby="reason-title">
          <div className="shell">
            <div className="split reasons-layout">
              <Reveal><h2 id="reason-title">Почему ты всё ещё работаешь за <span>30 тысяч?</span></h2></Reveal>
              <motion.ul className="reason-list" variants={sectionSequence} initial={light ? false : 'hidden'} whileInView="visible" viewport={{ once: true, amount: 0.16 }}>
                {copy.reasons.map(([title, description]) => (
                  <motion.li key={title} variants={sectionItem}>
                    <span className="reason-equals" aria-hidden="true">=</span>
                    <div><h3>{title}</h3><p>{description}</p></div>
                  </motion.li>
                ))}
              </motion.ul>
            </div>
            <Reveal className="promise"><h3>{copy.promise.title.replace(/:$/, '')}</h3><Checklist items={copy.promise.points} /></Reveal>
          </div>
        </section>

        <section id="program" tabIndex={-1} className="section program" aria-labelledby="program-title">
          <Reveal className="shell">
            <h2 className="display-heading" id="program-title">Как мы это сделаем по шагам</h2>
            <div className="lessons">
              {copy.lessons.map((lesson, index) => (
                <motion.details key={lesson.label} initial={light ? false : { opacity: 0.72, y: 15 }}
                  whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: light ? 0 : 0.45, delay: light ? 0 : index * 0.05 }}>
                  <summary><span className="lesson-number" aria-hidden="true">{index === copy.lessons.length - 1 ? '+' : String(index + 1).padStart(2, '0')}</span><span><span className="lesson-label">{lesson.label}</span><span className="lesson-title">{lesson.title}</span></span><ChevronDown className="chevron" size={24} aria-hidden="true" /></summary>
                  <div className="lesson-content"><Checklist items={lesson.points} /><p className="lesson-result"><strong>Результат</strong>{lesson.result}</p></div>
                </motion.details>
              ))}
            </div>
          </Reveal>
        </section>

        <section id="practice" className="section practice" aria-labelledby="practice-title">
          <div className="shell split practice-grid">
            <div>
              <Reveal><h2 id="practice-title">{copy.practice.title}</h2><p className="section-intro">{copy.practice.intro}</p></Reveal>
              <Reveal className="practice-points"><Checklist items={copy.practice.points} /></Reveal>
            </div>
            <Reveal className="practice-sheet">
              {config.media.casePage ? <Illustration media={config.media.casePage} className="media" /> : <>
                <h3><FileText aria-hidden="true" size={23} /> Структура кейса</h3>
                <motion.ol className="practice-steps" variants={sectionSequence} initial={light ? false : 'hidden'} whileInView="visible" viewport={{ once: true, amount: 0.25 }}>
                  {copy.practice.steps.map((step) => <motion.li key={step} variants={sectionItem}>{step}</motion.li>)}
                </motion.ol>
              </>}
              <p className="practice-result"><Check aria-hidden="true" size={20} />{copy.practice.result}</p>
            </Reveal>
          </div>
        </section>

        <section className="section bonuses" aria-labelledby="bonus-title">
          <div className="shell">
            <Reveal className="bonus-heading"><h2 id="bonus-title">Бонусы</h2><p>{copy.bonuses.note}</p></Reveal>
            <motion.ul className="bonus-grid" variants={sectionSequence} initial={light ? false : 'hidden'} whileInView="visible" viewport={{ once: true, amount: 0.12 }}>
              {copy.bonuses.items.map((item, index) => {
                const Icon = bonusIcons[index];
                return <motion.li className="bonus-card" key={item} variants={sectionItem}>
                  <div className="bonus-figure" aria-hidden="true"><div className="bonus-paper"><Icon size={32} strokeWidth={1.4} /><span /><span /><span /></div></div>
                  <h3>{item}</h3>
                </motion.li>;
              })}
            </motion.ul>
          </div>
        </section>

        <section id="tariffs" tabIndex={-1} className="section tariffs" aria-labelledby="tariffs-title">
          <Reveal className="shell">
            <h2 id="tariffs-title">Тарифы</h2>
            <div className="tariff-grid">
              {copy.plans.map((plan, index) => {
                const url = index === 0 ? config.payment.self : config.payment.review;
                const noteId = 'payment-preview-' + index;
                return (
                  <article className="plan" key={plan.title}>
                    <h3>{plan.title}</h3>
                    <p className="plan-price">{priceFormatter.format(plan.price)}</p>
                    <p className="plan-audience">{plan.audience}</p>
                    <Checklist items={plan.points} />
                    <div className="plan-action">
                      {url ? <a className="button" href={url} aria-label={'Выбрать тариф «' + plan.title + '»'}>Выбрать тариф</a> :
                        <><button className="button" type="button" aria-disabled="true" aria-describedby={noteId} aria-label={'Выбрать тариф «' + plan.title + '»'}>Выбрать тариф</button><p id={noteId}>Ссылка на оплату будет подключена</p></>}
                    </div>
                  </article>
                );
              })}
            </div>
          </Reveal>
        </section>

        <section id="about" tabIndex={-1} className="section about" aria-labelledby="about-title">
          <Reveal className="shell about-panel">
            {config.media.author ? <Illustration media={config.media.author} className="author-portrait" /> :
              <div className="about-ornaments" aria-hidden="true"><i /><i /><i /><i /></div>}
            <p className="kicker">Вика Тоцкая</p>
            <h2 className="display-heading" id="about-title">{copy.author.title}</h2>
            <div className="author-bio">{copy.author.bio.map((line) => <ScrollLine key={line} text={line} light={light} />)}</div>
            <p className="author-transition">{copy.author.transition}</p>
          </Reveal>
        </section>

        <CourseResults light={light} />

        <section className="section formats" aria-labelledby="format-title">
          <Reveal className="shell">
            <h2 id="format-title">Как всё будет проходить</h2>
            <div className="format-grid">
              {copy.formats.map(({ title, points }, index) => {
                const Icon = formatIcons[index];
                return <article key={title}><Icon aria-hidden="true" size={25} strokeWidth={1.6} /><h3>{title}</h3><Checklist items={points} /></article>;
              })}
            </div>
          </Reveal>
        </section>

        <section className="section important" aria-labelledby="important-title">
          <Reveal className="shell split"><h2 id="important-title">Важно</h2><Checklist items={copy.important} /></Reveal>
        </section>

        <section id="faq" className="section faq" aria-labelledby="faq-title">
          <Reveal className="shell split">
            <h2 id="faq-title">Частые вопросы</h2>
            <div className="faq-list">
              {copy.faq.map(({ question, answer }) => (
                <details key={question}>
                  <summary>{question}<ChevronDown className="chevron" size={21} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </section>

        <section id="cases" className="section cases" aria-labelledby="cases-title">
          <Reveal className="shell split">
            <h2 id="cases-title">Кейсы</h2>
            {config.cases.length > 0 ? (
              <motion.div className="case-list" variants={sectionSequence} initial={light ? false : 'hidden'} whileInView="visible" viewport={{ once: true, amount: 0.16 }}>
                {config.cases.map(({ title, description, media }) => (
                  <motion.article key={title} variants={sectionItem}>
                    <h3>{title}</h3><p>{description}</p>
                    {media && <Illustration media={media} className="media" />}
                  </motion.article>
                ))}
              </motion.div>
            ) : <div className="case-card">
              <FileText aria-hidden="true" size={26} strokeWidth={1.5} />
              <div><h3>Кейс на своём проекте</h3><p>{copy.practice.result}.</p><a className="text-link" href="#practice">Подробнее о практикуме</a></div>
            </div>}
          </Reveal>
        </section>

        <section className="section final" aria-labelledby="final-title">
          <Reveal className="shell final-inner">
            <h2 id="final-title">{copy.final.title}</h2>
            <div className="final-action">
              <p>От {priceFormatter.format(Math.min(...copy.plans.map(({ price }) => price)))}</p>
              <a className="button" href="#tariffs">Выбрать формат</a>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="footer" id="contacts" aria-labelledby="footer-title">
        <div className="shell split footer-inner">
          <div>
            <a className="brand" href="#main">Дорогой СММ</a>
            <p>Мини-курс Вики Тоцкой</p>
          </div>
          <div className="footer-legal">
            <h2 id="footer-title">Контакты и реквизиты</h2>
            {footer.legalDetails && <p>{footer.legalDetails}</p>}
            {[...footer.contacts, ...footer.documents].map(({ label, href }) => <a className="text-link" key={href} href={href}>{label}</a>)}
            {!footer.legalDetails && footer.contacts.length === 0 && footer.documents.length === 0 &&
              <p className="pending-copy">Контакты, реквизиты и документы появятся здесь перед стартом продаж.</p>}
          </div>
        </div>
      </footer>
    </MotionConfig>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
