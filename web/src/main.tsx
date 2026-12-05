import { createRoot } from 'react-dom/client';
import { MotionConfig, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue, type Variants } from 'framer-motion';
import { Check, ChevronDown, ClipboardList, FileText, Layers3, MessageCircle, Mic, Play, ScanLine, ShieldCheck } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { config, copy } from './content';
import '@fontsource-variable/manrope';
import heroSculpture from './assets/hero-sculpture.webp';
import authorRibbon from './assets/author-ribbon.webp';
import authorBow from './assets/author-bow.webp';
import authorRose from './assets/author-rose.webp';
import authorStar from './assets/author-star.webp';
import './style.css';

const authorOrnaments = [authorRibbon, authorBow, authorRose, authorStar];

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

function BlockHeading({ id, children }: { id: string; children: ReactNode }) {
  const reduced = useReducedMotion();

  return (
    <motion.h2 id={id} className="display-heading block-heading"
      initial={reduced ? false : { opacity: 0.68, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.26 }}
      transition={{ duration: reduced ? 0 : 0.62, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.h2>
  );
}

const revealCards: Variants = {
  hidden: { opacity: 0.64, y: 24, scale: 0.98 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.57, ease: [0.22, 1, 0.36, 1] } },
};

const comparePlans: Variants = {
  hidden: (index: number) => ({ opacity: 0.66, x: index === 0 ? -19 : 19 }),
  visible: { opacity: 1, x: 0, transition: { duration: 0.68, ease: [0.22, 1, 0.36, 1] } },
};

function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="checklist">
      {items.map((item) => <li key={item}><Check aria-hidden="true" size={19} /><span>{item}</span></li>)}
    </ul>
  );
}

type Media = NonNullable<typeof config.media.priceList>;

function Illustration({ media, className, priority = false }: { media: Media; className: string; priority?: boolean }) {
  return (
    <figure className={className}>
      <img src={media.src} alt={media.alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} />
      {media.transcript && <figcaption>{media.transcript}</figcaption>}
    </figure>
  );
}

const root = document.getElementById('root')!;
const page = root.dataset.page;
const home = page ? '../' : './';

function HeroScene({ title, offer, light }: { title: string; offer: string; light: boolean | null }) {
  const portrait = config.media.portrait;
  const x = useSpring(0, { stiffness: 85, damping: 20 });
  const y = useSpring(0, { stiffness: 85, damping: 20 });
  const frame = useRef<HTMLDivElement>(null);
  const magnet = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start start', 'end start'] });
  const drift = useTransform(scrollYProgress, [0, 1], [0, portrait ? 22 : 62]);
  const tilt = useTransform(scrollYProgress, [0, 1], [0, portrait ? -2 : -8]);
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div ref={frame} className={portrait ? 'hero-frame hero-with-portrait shell' : 'hero-frame shell'}
        onPointerMove={(event) => {
          if (light || event.pointerType !== 'mouse') return;
          const bounds = magnet.current?.getBoundingClientRect();
          if (!bounds) return;
          const dx = event.clientX - (bounds.left - x.get() + bounds.width / 2);
          const dy = event.clientY - (bounds.top - y.get() + bounds.height / 2);
          const near = Math.abs(dx) < bounds.width / 2 + 90 && Math.abs(dy) < bounds.height / 2 + 90;
          x.set(near ? dx * (portrait ? 0.04 : 0.15) : 0);
          y.set(near ? dy * (portrait ? 0.035 : 0.12) : 0);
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
          <motion.div className="hero-drift" style={{ y: light ? 0 : drift, rotate: light ? 0 : tilt }}>
            <motion.div ref={magnet} className="hero-magnet" style={{ x, y }}>
              {portrait ? <Illustration media={portrait} className="hero-portrait" priority /> :
                <img className="hero-sculpture" src={heroSculpture} alt="" fetchPriority="high" />}
            </motion.div>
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
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const right = useTransform(scrollYProgress, [0, 1], [-190, 0]);
  const left = useTransform(scrollYProgress, [0, 1], [0, -190]);
  const rows = [copy.materials.slice(0, 4), copy.materials.slice(4)];

  return (
    <div ref={ref} className="marquee" data-reduced={Boolean(light)}>
      <div className="marquee-rows">
        {rows.map((row, rowIndex) => (
          <motion.div className="marquee-track" key={rowIndex} style={{ x: light ? 0 : rowIndex === 0 ? right : left }}>
            {Array.from({ length: light ? 1 : 2 }, (_, group) => (
              <ul className="marquee-group" key={group} aria-hidden={group > 0 || undefined}>
                {row.map(({ title }) => <li className="marquee-tile" key={title}><strong>{title}</strong></li>)}
              </ul>
            ))}
          </motion.div>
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

function SiteNav({ light }: { light: boolean | null }) {
  return (
    <header className="header">
      <motion.nav className="shell header-inner" aria-label="Навигация по сайту"
        initial={light ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: light ? 0 : 0.55 }}>
        <a href={page ? home : '#main'} aria-current={!page ? 'page' : undefined}>Главная</a>
        <a href={page ? home + '#program' : '#program'}>Программа</a>
        <a href={page ? home + '#practice' : '#practice'}>Практикум</a>
        <a href={page ? home + '#tariffs' : '#tariffs'}>Тарифы</a>
      </motion.nav>
    </header>
  );
}

function LessonList({ light }: { light: boolean | null }) {
  return (
    <div className="lessons">
      {copy.lessons.map((lesson, index) => (
        <motion.details key={lesson.label} initial={light ? false : { opacity: 0.72, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: light ? 0 : 0.45, delay: light ? 0 : index * 0.05 }}>
          <summary>
            <span className="lesson-number" aria-hidden="true">{index === copy.lessons.length - 1 ? '+' : String(index + 1).padStart(2, '0')}</span>
            <span>
              <span className="lesson-label">{lesson.label}</span>
              <span className="lesson-title">{lesson.title}</span>
              <span className="lesson-outcome">{lesson.result}</span>
            </span>
            <ChevronDown className="chevron" size={24} aria-hidden="true" />
          </summary>
          <div className="lesson-content"><Checklist items={lesson.points} /></div>
        </motion.details>
      ))}
    </div>
  );
}

function CaseStep({ title, description, index }: { title: string; description: string; index: number }) {
  const marker = useRef<HTMLSpanElement>(null);
  const arrived = useInView(marker, { once: true, margin: '0px 0px -12% 0px' });

  return (
    <li data-arrived={arrived}>
      <span ref={marker} className="practice-step-marker" aria-hidden="true">
        <span className="practice-step-number">0{index + 1}</span>
      </span>
      <div className="practice-step-card"><h3>{title}</h3><p>{description}</p></div>
    </li>
  );
}

function CaseSteps() {
  return (
    <ol className="practice-steps">
      {copy.practice.steps.map((step, index) => <CaseStep key={step.title} {...step} index={index} />)}
    </ol>
  );
}

function CaseList({ light }: { light: boolean | null }) {
  if (config.cases.length === 0) return null;
  return (
    <section id="cases" className="section cases" aria-labelledby="cases-title">
      <div className="shell">
        <h2 id="cases-title">Кейсы</h2>
        <motion.div className="case-list" variants={sectionSequence} initial={light ? false : 'hidden'} whileInView="visible" viewport={{ once: true, amount: 0.16 }}>
          {config.cases.map(({ title, description, media }) => (
            <motion.article key={title} variants={sectionItem}>
              <h3>{title}</h3><p>{description}</p>
              {media && <Illustration media={media} className="media" />}
            </motion.article>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

function PracticeSection({ light, standalone = false }: { light: boolean | null; standalone?: boolean }) {
  return (
    <section id="practice" tabIndex={-1} className="section practice" aria-labelledby="practice-title">
      <div className="shell">
        <BlockHeading id="practice-title">{standalone ? 'Как собрать кейс' : 'Кейс без данных о выручке'}</BlockHeading>
        <p className="block-intro">{copy.practice.intro}</p>
        {config.media.casePage && <Illustration media={config.media.casePage} className="media" />}
        <CaseSteps />
        <motion.div className="practice-deliverable"
          initial={light ? false : { opacity: 0.64, scale: 0.96 }}
          whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: light ? 0 : 0.58, ease: [0.22, 1, 0.36, 1] }}>
          <div className="practice-symbol" aria-hidden="true"><FileText size={27} strokeWidth={1.5} /></div>
          <div><h3>Твой готовый кейс</h3><p>{copy.practice.result}.</p></div>
        </motion.div>
      </div>
    </section>
  );
}

function CourseComparison({ light }: { light: boolean | null }) {
  const [selected, setSelected] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const { topics, masha, vika } = copy.comparison;

  return (
    <section className="section reasons" aria-labelledby="reason-title" id="comparison">
      <div className="shell">
        <BlockHeading id="reason-title">Почему у Маши чек <span>30 тысяч?</span></BlockHeading>
        <p className="block-intro">Сравни, как Маша и Вика объясняют клиенту, за что он платит.</p>
        <div className="comparison-stage">
          <div className="comparison-profiles">
            {[masha, vika].map((person, index) => (
              <motion.div className={'comparison-profile ' + (index ? 'profile-vika' : 'profile-masha')} key={person.name}
                initial={light ? false : { opacity: 0.66, x: index ? 18 : -18 }}
                whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.24 }}
                transition={{ duration: light ? 0 : 0.68, delay: light ? 0 : index * 0.14, ease: [0.22, 1, 0.36, 1] }}>
                <h3>{person.name}</h3>
                <p className="comparison-price">{person.price}<span>₽</span></p>
                <p className="comparison-caption">{person.note} · за проект</p>
              </motion.div>
            ))}
          </div>
          <div className="comparison-tabs" role="tablist" aria-label="Что сравниваем" onKeyDown={(event) => {
            const offsets: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 };
            const offset = offsets[event.key];
            if (offset === undefined && event.key !== 'Home' && event.key !== 'End') return;
            event.preventDefault();
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? topics.length - 1 : (selected + offset + topics.length) % topics.length;
            setSelected(next);
            buttons.current[next]?.focus();
          }}>
            {topics.map((topic, index) => <button type="button" role="tab" key={topic.label} id={'comparison-tab-' + index}
              aria-controls={'comparison-panel-' + index} aria-selected={selected === index} tabIndex={selected === index ? 0 : -1}
              ref={element => { buttons.current[index] = element; }} onClick={() => setSelected(index)}>
              {topic.label}
            </button>)}
          </div>
          {topics.map((topic, index) => (
            <div role="tabpanel" className="comparison-panel" key={topic.label} id={'comparison-panel-' + index}
              aria-labelledby={'comparison-tab-' + index} tabIndex={0} hidden={selected !== index}>
              {selected === index && <div className="comparison-answers">
                {[topic.masha, topic.vika].map(([title, description], column) => (
                  <motion.article key={title} className={column ? 'comparison-answer answer-vika' : 'comparison-answer'}
                    initial={light ? false : { opacity: 0.42, y: 9 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: light ? 0 : 0.38, delay: light ? 0 : column * 0.08, ease: 'easeOut' }}>
                    <p className="comparison-owner">{column ? 'Вика' : 'Маша'}</p>
                    <h3>{title}</h3><p>{description}</p>
                  </motion.article>
                ))}
              </div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CourseEssentials({ light }: { light: boolean | null }) {
  const icons = [FileText, ScanLine, ShieldCheck];

  return (
    <section className="section important" aria-labelledby="important-title">
      <div className="shell">
        <BlockHeading id="important-title">Важно</BlockHeading>
        <div className="essentials-board">
          <motion.div className="essentials-art" aria-hidden="true"
            initial={light ? false : { opacity: 0.65, scale: 0.9, rotate: -4 }}
            whileInView={{ opacity: 1, scale: 1, rotate: 0 }} viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: light ? 0 : 0.76, ease: [0.22, 1, 0.36, 1] }}>
            <div className="essentials-document essentials-report"><Layers3 size={25} strokeWidth={1.6} /><b>Отчёт</b><i /><i /></div>
            <div className="essentials-document essentials-proposal"><ClipboardList size={25} strokeWidth={1.6} /><b>КП</b><i /><i /></div>
            <div className="essentials-document essentials-price"><FileText size={25} strokeWidth={1.6} /><b>Прайс</b><i /><i /></div>
          </motion.div>
          <motion.ul className="important-list" variants={sectionSequence} initial={light ? false : 'hidden'}
            whileInView="visible" viewport={{ once: true, amount: 0.2 }}>
            {copy.important.map(({ title, description }, index) => {
              const Icon = icons[index];
              return <motion.li key={title} variants={revealCards}>
                <Icon size={23} strokeWidth={1.6} aria-hidden="true" />
                <div><h3>{title}</h3><p>{description}</p></div>
              </motion.li>;
            })}
          </motion.ul>
        </div>
      </div>
    </section>
  );
}

function CourseFormat() {
  const light = useReducedMotion();
  const icons = [Play, ClipboardList, MessageCircle, Mic];

  return (
    <section className="section formats" aria-labelledby="format-title">
      <div className="shell">
        <BlockHeading id="format-title">Как проходит обучение</BlockHeading>
        <motion.div className="format-grid" variants={sectionSequence} initial={light ? false : 'hidden'}
          whileInView="visible" viewport={{ once: true, amount: 0.18 }}>
          {copy.formats.map(({ title, points }, index) => {
            const Icon = icons[index];
            return <motion.article key={title} variants={revealCards}>
              <div className="format-symbol" aria-hidden="true"><Icon size={25} strokeWidth={1.7} /></div>
              <div><h3>{title}</h3><Checklist items={points} /></div>
            </motion.article>;
          })}
        </motion.div>
      </div>
    </section>
  );
}

function DetailPage({ light }: { light: boolean | null }) {
  const isPractice = page === 'practice';
  return (
    <main id="main" className="detail-page" tabIndex={-1}>
      <section className="section detail-hero">
        <Reveal className="shell">
          <h1 className="display-heading">{isPractice ? 'Практикум' : 'Программа'}</h1>
          <p>{isPractice ? copy.practice.title : copy.hero.format}</p>
        </Reveal>
      </section>
      {isPractice ? <>
        <PracticeSection light={light} standalone />
        <CaseList light={light} />
      </> : <>
        <section className="section program">
          <div className="shell"><h2 className="display-heading">Содержание уроков</h2><LessonList light={light} /></div>
        </section>
        <section className="section detail-note"><div className="shell split"><h2>{copy.promise.title.replace(/:$/, '')}</h2><Checklist items={copy.promise.points} /></div></section>
        <CourseFormat />
      </>}
      <div className="shell detail-links">
        <a className="text-link" href={home + (isPractice ? 'program/' : 'practice/')}>{isPractice ? 'Смотреть программу' : 'Смотреть практикум'}</a>
        <a className="button button-cream" href={home + '#tariffs'}>Выбрать формат</a>
      </div>
    </main>
  );
}

function App() {
  const light = useReducedMotion();
  const bonusIcons = [FileText, Layers3, ClipboardList];
  const bonusLabels = ['КП', 'Отчёт', 'Бриф'];
  const priceFormatter = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
  const footer = config.footer;

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#main">К содержанию</a>
      <SiteNav light={light} />

      {page ? <DetailPage light={light} /> : (
      <main id="main" tabIndex={-1}>
        <HeroScene title={copy.hero.title} offer={copy.hero.offer} light={light} />

        <section className="section audience" aria-labelledby="audience-title">
          <div className="shell">
            <BlockHeading id="audience-title">Для кого эта программа</BlockHeading>
            <motion.ul className="audience-list" variants={sectionSequence} initial={light ? false : 'hidden'}
              whileInView="visible" viewport={{ once: true, amount: 0.15 }}>
              {copy.audience.map((text) => {
                const separator = text.indexOf(':');
                return <motion.li key={text} variants={revealCards}><h3>{text.slice(0, separator)}</h3><p>{text.slice(separator + 2)}</p></motion.li>;
              })}
            </motion.ul>
          </div>
        </section>

        <CourseComparison light={light} />

        <section id="program" tabIndex={-1} className="section program" aria-labelledby="program-title">
          <div className="shell">
            <Reveal className="program-heading"><h2 className="display-heading" id="program-title">Программа</h2><p>{copy.hero.format}</p></Reveal>
            <LessonList light={light} />
          </div>
        </section>

        <PracticeSection light={light} />

        <section className="section bonuses" aria-labelledby="bonus-title">
          <div className="shell">
            <BlockHeading id="bonus-title">Бонусы</BlockHeading>
            <p className="block-intro">{copy.bonuses.note}</p>
            <motion.ul className="bonus-grid" variants={sectionSequence} initial={light ? false : 'hidden'}
              whileInView="visible" viewport={{ once: true, amount: 0.17 }}>
              {copy.bonuses.items.map((item, index) => {
                const Icon = bonusIcons[index];
                return <motion.li className="bonus-card" key={item} variants={revealCards}>
                  <div className="bonus-art" aria-hidden="true">
                    <div className="bonus-document"><Icon size={24} strokeWidth={1.5} /><b>{bonusLabels[index]}</b><i /><i /></div>
                  </div>
                  <h3>{item}</h3>
                </motion.li>;
              })}
            </motion.ul>
          </div>
        </section>

        <section id="tariffs" tabIndex={-1} className="section tariffs" aria-labelledby="tariffs-title">
          <div className="shell">
            <BlockHeading id="tariffs-title">Тарифы</BlockHeading>
            <motion.div className="tariff-grid" variants={sectionSequence} initial={light ? false : 'hidden'}
              whileInView="visible" viewport={{ once: true, amount: 0.17 }}>
              {copy.plans.map((plan, index) => {
                const url = index === 0 ? config.payment.self : config.payment.review;
                const noteId = 'payment-preview-' + index;
                const withReview = index === 1;
                const action = withReview ? 'Выбрать с разбором' : 'Выбрать «Сам»';
                return (
                  <motion.article className={withReview ? 'plan plan-review' : 'plan plan-self'} key={plan.title} variants={comparePlans} custom={index}>
                    <div className="plan-header">
                      <h3>{plan.title}</h3>
                      {withReview && <Mic className="plan-review-icon" size={24} aria-hidden="true" />}
                    </div>
                    <p className="plan-price">{priceFormatter.format(plan.price)}</p>
                    <p className="plan-audience">{plan.audience.replace(/^Для кого: /, '')}</p>
                    {withReview && <p className="plan-highlight"><Mic size={20} aria-hidden="true" />{plan.points[1]}</p>}
                    <Checklist items={withReview ? [plan.points[0], plan.points[2]] : plan.points} />
                    <div className="plan-action">
                      {url ? <a className="button" href={url}>{action}</a> :
                        <><button className="button" type="button" aria-disabled="true" aria-describedby={noteId}>{action}</button><p id={noteId}>Ссылка на оплату будет подключена</p></>}
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
          </div>
        </section>

        <section id="about" tabIndex={-1} className="section about" aria-labelledby="about-title">
          <Reveal className="shell about-panel">
            <div className="about-ornaments" aria-hidden="true">
              {authorOrnaments.map((source, index) => (
                <motion.img key={source} src={source} alt="" loading="lazy" decoding="async"
                  initial={light ? false : { opacity: 0, y: 18, scale: 0.9 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: light ? 0 : 0.65, delay: light ? 0 : index * 0.12, ease: 'easeOut' }} />
              ))}
            </div>
            <p className="kicker">Вика Тоцкая</p>
            <h2 className="display-heading" id="about-title">{copy.author.title}</h2>
            <div className="about-story">
              {config.media.author && <Illustration media={config.media.author} className="author-portrait" />}
              <div className="about-story-copy">
                <div className="author-bio">{copy.author.bio.map((line) => <ScrollLine key={line} text={line} light={light} />)}</div>
                <p className="author-transition">{copy.author.transition}</p>
              </div>
            </div>
          </Reveal>
        </section>

        <CourseResults light={light} />

        <CourseFormat />

        <CourseEssentials light={light} />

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

        <CaseList light={light} />

        <section className="section final" aria-labelledby="final-title">
          <div className="shell final-inner">
            <BlockHeading id="final-title">{copy.final.title}</BlockHeading>
            <motion.div className="final-action"
              initial={light ? false : { opacity: 0.65, scale: 0.94 }} whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.7 }} transition={{ duration: light ? 0 : 0.62, ease: [0.22, 1, 0.36, 1] }}>
              <a className="button button-cream" href="#tariffs">Выбрать формат</a>
              <p>От {priceFormatter.format(Math.min(...copy.plans.map(({ price }) => price)))}</p>
            </motion.div>
          </div>
        </section>
      </main>
      )}

      <footer className="footer" id="contacts" aria-labelledby="footer-title">
        <div className="shell split footer-inner">
          <div>
            <a className="brand" href={page ? home : '#main'}>Дорогой СММ</a>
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

createRoot(root).render(<App />);
