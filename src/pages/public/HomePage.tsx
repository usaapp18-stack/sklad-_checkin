import React, { useEffect, useRef, useState } from 'react';
import { PUBLIC_SITE_CONFIG, PublicSiteConfig, trackAnalyticsEvent } from '../../config/site';
import { navigate } from '../../utils/router';
import { BrandWord } from '../../components/common/BrandLogo';
import { HeroWorkspacePreview } from '../../components/public/HeroWorkspacePreview';
import { MobileQrCheckinShowcase } from '../../components/public/MobileQrCheckinShowcase';
import { PublicHeader } from '../../components/public/PublicHeader';
import { PublicFooter } from '../../components/public/PublicFooter';
import { TariffSection } from '../../components/public/TariffSection';
import { FAQ_ITEMS } from './FaqPage';
import { useApp } from '../../context/AppContext';
import warehouseAboutImg from '../../assets/images/warehouse_about_1795521157571.jpg';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Store,
  UserCheck,
  Users,
  Warehouse,
} from 'lucide-react';

interface StatSpec {
  id: string;
  target: number | null;
  decimals?: number;
  suffix?: string;
  staticText?: string;
  initialText: string;
  caption: string;
}

const STATS_LIST: StatSpec[] = [
  {
    id: 'setup',
    target: 10,
    suffix: ' МИН',
    initialText: '0 МИН',
    caption: 'Запуск первой точки: регистрация, график и печать QR-проходной без внедренцев',
  },
  {
    id: 'modules',
    target: 9,
    suffix: '',
    initialText: '0',
    caption: 'Готовых модулей с первого дня: от QR и GPS-явки до ведомости в Excel',
  },
  {
    id: 'clarity',
    target: 100,
    suffix: '%',
    initialText: '0%',
    caption: 'Прозрачность отработанных часов, перерывов и начислений для всей команды',
  },
  {
    id: 'trial',
    target: 7,
    suffix: ' ДН.',
    initialText: '0 ДН.',
    caption: 'Бесплатный полный доступ для команд в России и СНГ без привязки карты',
  },
  {
    id: 'export',
    target: null,
    staticText: '1 КЛИК',
    initialText: '1 КЛИК',
    caption: 'Выгрузка готового табеля и расчёта ФОТ в Excel (.xlsx) вместо часов сверки',
  },
];

interface AudienceSegmentSpec {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  points: string[];
  icon: React.ElementType;
}

const AUDIENCE_SEGMENTS: AudienceSegmentSpec[] = [
  {
    id: 'pvz',
    num: '01.',
    title: 'Сети ПВЗ и пункты выдачи',
    subtitle: 'Ozon, Wildberries, Яндекс Маркет и локальные точки выдачи.',
    points: [
      'Утренний контроль открытия каждой точки без звонков',
      'Быстрая замена сотрудника через биржу смен',
      'Учёт сменных ставок и доплат за выход в усиление',
    ],
    icon: Store,
  },
  {
    id: 'fulfillment',
    num: '02.',
    title: 'Фулфилмент-центры и дарксторы',
    subtitle: 'Потоковая приёмка, сборка, упаковка и ночные отгрузки.',
    points: [
      'Разделение работников по участкам и зонам склада',
      'Отдельные правила для ночных смен и подработчиков',
      'Точный учёт перерывов и чистого отработанного времени',
    ],
    icon: Warehouse,
  },
  {
    id: 'terminals',
    num: '03.',
    title: 'Склады и распределительные хабы',
    subtitle: 'От одного собственного склада до сети до 30 площадок.',
    points: [
      'QR-проходная и GPS-радиус без покупки терминалов СКУД',
      'Запрет повторных отметок за день и история правок',
      'Анализ ФОТ, аренды и окупаемости каждой площадки',
    ],
    icon: Building2,
  },
];

interface BeforeAfterRow {
  topic: string;
  before: string;
  after: string;
}

const BEFORE_AFTER_ROWS: BeforeAfterRow[] = [
  {
    topic: 'Явка на смену',
    before: 'Пишут в чат «я на месте» — возможны опоздания и отметки из дома.',
    after: 'Сканирование QR на точке + проверка GPS-радиуса, не более 1 активной смены за дату.',
  },
  {
    topic: 'Графики и замены',
    before: 'Долгая переписка в мессенджерах при каждом отгуле, болезни или замене.',
    after: 'Шаблоны 2/2, 3/3, 5/2, учёт пожеланий команды и биржа подмен с подтверждением.',
  },
  {
    topic: 'Часы, перерывы и ночи',
    before: 'Ручной пересчёт переработок, ночных смен и коэффициентов в конце месяца.',
    after: 'Автовычет перерыва, сменные или почасовые ставки, ночные доплаты и статус старшего.',
  },
  {
    topic: 'Расчёт и выдача ФОТ',
    before: 'Споры в день зарплаты «почему меньше» и часы сверки в разрозненных таблицах.',
    after: 'Текущий доход виден работнику в кабинете, а ведомость в Excel (.xlsx) готова за секунду.',
  },
  {
    topic: 'Запуск и стоимость',
    before: 'Долгое внедрение дорогих систем, покупка оборудования и обучение команды.',
    after: 'Старт за 10 минут с обычного смартфона от 1 900 ₽/мес · 7 дней бесплатно без карты.',
  },
];

function clamp(v: number, min = 0, max = 1): number {
  return v < min ? min : v > max ? max : v;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function runGlitchReveal(el: HTMLElement | null, delayMs: number, reducedMotion: boolean, onComplete?: () => void) {
  if (!el) return;
  if (reducedMotion || typeof el.animate !== 'function') {
    el.classList.remove('kv-ent');
    el.style.opacity = '1';
    onComplete?.();
    return;
  }

  const anim = el.animate(
    [
      {
        opacity: 0,
        clipPath: 'inset(0 100% 0 0)',
        transform: 'translateX(-0.05em)',
        textShadow: '-0.12em 0 0 rgba(47,99,255,0.8), 0.07em 0 0 rgba(17,17,17,0.25)',
        offset: 0,
      },
      {
        opacity: 1,
        clipPath: 'inset(0 38% 0 0)',
        transform: 'translateX(0.035em)',
        textShadow: '0.09em 0 0 rgba(47,99,255,0.65), -0.05em 0 0 rgba(17,17,17,0.3)',
        offset: 0.3,
      },
      {
        opacity: 0.8,
        clipPath: 'inset(0 0 0 0)',
        transform: 'translateX(-0.018em)',
        textShadow: '-0.045em 0 0 rgba(47,99,255,0.55), 0.025em 0 0 rgba(17,17,17,0.2)',
        offset: 0.55,
      },
      {
        opacity: 1,
        clipPath: 'inset(0 0 0 0)',
        transform: 'translateX(0.008em)',
        textShadow: '0.015em 0 0 rgba(47,99,255,0.35), 0 0 0 transparent',
        offset: 0.78,
      },
      {
        opacity: 1,
        clipPath: 'inset(0 0 0 0)',
        transform: 'none',
        textShadow: 'none',
        offset: 1,
      },
    ],
    {
      duration: 900,
      delay: delayMs,
      easing: 'steps(14, end)',
      fill: 'backwards',
    }
  );

  anim.onfinish = () => {
    el.classList.remove('kv-ent');
    el.style.opacity = '1';
    onComplete?.();
  };
}

function runFadeUp(el: HTMLElement | null, distancePx: number, durationMs: number, delayMs: number, reducedMotion: boolean) {
  if (!el) return;
  if (reducedMotion || typeof el.animate !== 'function') {
    el.classList.remove('kv-ent');
    el.style.opacity = '1';
    return;
  }

  const anim = el.animate(
    [
      { opacity: 0, transform: `translateY(${distancePx}px)` },
      { opacity: 1, transform: 'none' },
    ],
    {
      duration: durationMs,
      delay: delayMs,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
      fill: 'backwards',
    }
  );

  anim.onfinish = () => {
    el.classList.remove('kv-ent');
    el.style.opacity = '1';
  };
}

export const HomePage: React.FC = () => {
  const { authStatus, authSession } = useApp();
  const isAuthenticated = authStatus === 'AUTHENTICATED' && Boolean(authSession);
  const [siteConfig, setSiteConfig] = useState<PublicSiteConfig>(PUBLIC_SITE_CONFIG);

  const hwrapRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const overlineRef = useRef<HTMLDivElement>(null);
  const ledeRef = useRef<HTMLParagraphElement>(null);
  const btnsRef = useRef<HTMLDivElement>(null);
  const trustRef = useRef<HTMLDivElement>(null);
  const hlLinesRef = useRef<(HTMLSpanElement | null)[]>([]);
  const hzRef = useRef<HTMLDivElement>(null);

  const statsSectionRef = useRef<HTMLElement>(null);
  const photoBoxRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const bigLinesRef = useRef<(HTMLSpanElement | null)[]>([]);
  const statLiRefs = useRef<(HTMLLIElement | null)[]>([]);
  const statNumRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/v1/public/config')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!cancelled && data?.success && data.config) {
          setSiteConfig(prev => ({ ...prev, ...data.config }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!prefersReduced) {
      root.classList.add('js-anim');
    } else {
      root.classList.remove('js-anim');
      root.classList.add('anim-done');
    }

    const failsafeTimer = window.setTimeout(() => {
      root.classList.add('anim-done');
    }, 3500);

    let heroRevealDone = prefersReduced;

    const updateUnitsAndLayout = () => {
      const vw = root.clientWidth || window.innerWidth;
      const vh = root.clientHeight || window.innerHeight;
      const isShortLand = vh < 650 && vw > vh;
      const isMobilePort = vw < 900 || (vw < 1024 && vh >= vw);
      const isCompactStats = vw < 1024 || isShortLand;
      const useSticky = !isCompactStats && !prefersReduced;

      root.classList.toggle('m-port', isMobilePort);
      root.classList.toggle('m-land', isShortLand);
      root.classList.toggle('m-stats-stack', isCompactStats);
      root.classList.toggle('sticky', useSticky);

      const uc = Math.min(vw / 1440, vh / 900);
      const uv = Math.max(vw / 1440, vh / 900);
      const us = Math.min(vw / 1440, (vh - 64) / 900);
      const u = isMobilePort ? vw / 375 : uc;

      root.style.setProperty('--uc', `${uc}px`);
      root.style.setProperty('--uv', `${uv}px`);
      root.style.setProperty('--us', `${us}px`);
      root.style.setProperty('--u', `${u}px`);
    };

    updateUnitsAndLayout();

    // Hero entrance timeline
    if (prefersReduced) {
      document.querySelectorAll('.kv-ent').forEach(el => el.classList.remove('kv-ent'));
    } else {
      runFadeUp(overlineRef.current, 10, 650, 100, false);
      hlLinesRef.current.forEach((ln, idx) => {
        runGlitchReveal(ln, 180 + idx * 120, false, () => {
          if (idx === hlLinesRef.current.length - 1) {
            heroRevealDone = true;
          }
        });
      });
      runFadeUp(ledeRef.current, 12, 700, 680, false);
      runFadeUp(btnsRef.current, 12, 700, 800, false);
      runFadeUp(trustRef.current, 10, 650, 900, false);
      runFadeUp(previewRef.current, 18, 820, 300, false);
    }

    // Stats IntersectionObservers (animated count-up + photo reveal + glitch headline)
    const observers: IntersectionObserver[] = [];
    if (!prefersReduced && typeof IntersectionObserver !== 'undefined') {
      const obsOpts: IntersectionObserverInit = {
        threshold: 0,
        rootMargin: '0px 0px -10% 0px',
      };

      if (photoBoxRef.current) {
        const photoObs = new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            photoObs.disconnect();
            photoBoxRef.current?.classList.add('is-revealed');
            runFadeUp(introRef.current, 14, 900, 200, false);
          }
        }, obsOpts);
        photoObs.observe(photoBoxRef.current);
        observers.push(photoObs);
      }

      const headlineEl = statsSectionRef.current?.querySelector('.kv-big');
      if (headlineEl) {
        const hlObs = new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            hlObs.disconnect();
            bigLinesRef.current.forEach((ln, idx) => {
              runGlitchReveal(ln, idx * 130, false);
            });
          }
        }, obsOpts);
        hlObs.observe(headlineEl);
        observers.push(hlObs);
      }

      statLiRefs.current.forEach((liEl, idx) => {
        if (!liEl) return;
        const spec = STATS_LIST[idx];
        const numEl = statNumRefs.current[idx];
        if (numEl) {
          numEl.textContent = spec.initialText;
        }
        const statObs = new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            statObs.disconnect();
            runFadeUp(liEl, 12, 700, 0, false);
            runGlitchReveal(numEl, 60, false);

            if (typeof liEl.animate === 'function') {
              try {
                liEl.animate([{ '--hl': 0 } as any, { '--hl': 1 } as any], {
                  duration: 900,
                  delay: 60,
                  easing: 'cubic-bezier(0.7, 0, 0.2, 1)',
                  fill: 'backwards',
                });
              } catch {
                // ignore if custom property animation unsupported
              }
            }

            if (spec.target !== null && numEl) {
              const targetVal = spec.target;
              const startAt = performance.now();
              const dur = 1600;
              const tickCount = (ts: number) => {
                const k = clamp((ts - startAt) / dur);
                const eased = 1 - Math.pow(1 - k, 3);
                const val = targetVal * eased;
                if (spec.decimals) {
                  numEl.textContent = `${val.toFixed(spec.decimals)}${spec.suffix || ''}`;
                } else {
                  const rounded = Math.round(val);
                  const formatted =
                    rounded >= 1000
                      ? rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009')
                      : String(rounded);
                  numEl.textContent = `${formatted}${spec.suffix || ''}`;
                }
                if (k < 1) {
                  requestAnimationFrame(tickCount);
                }
              };
              requestAnimationFrame(tickCount);
            }
          }
        }, obsOpts);
        statObs.observe(liEl);
        observers.push(statObs);
      });
    } else {
      photoBoxRef.current?.classList.add('is-revealed');
      STATS_LIST.forEach((spec, idx) => {
        const numEl = statNumRefs.current[idx];
        if (!numEl) return;
        if (spec.staticText) {
          numEl.textContent = spec.staticText;
        } else if (spec.target !== null) {
          numEl.textContent = `${spec.target}${spec.suffix || ''}`;
        }
      });
    }

    const updateFrameForScroll = (scrollY: number) => {
      const vw = root.clientWidth || window.innerWidth;
      const vh = root.clientHeight || window.innerHeight;
      const isSticky = root.classList.contains('sticky');
      const hzEl = hzRef.current;
      const heroEl = heroRef.current;

      // When Hero is not pinned (mobile, tablet, short landscape, or reduced motion),
      // keep hero copy, headline, and live dashboard preview 100% visible without horizon-glow overlay.
      if (!isSticky) {
        if (hzEl) {
          hzEl.style.display = 'none';
        }
        if (heroEl) {
          heroEl.style.visibility = 'visible';
        }
        if (copyRef.current) {
          copyRef.current.style.opacity = '';
          copyRef.current.style.transform = '';
        }
        if (previewRef.current) {
          previewRef.current.style.opacity = '';
          previewRef.current.style.transform = '';
        }
        hlLinesRef.current.forEach(ln => {
          if (!ln) return;
          ln.style.transform = '';
          ln.style.textShadow = '';
          ln.style.clipPath = '';
        });
        return;
      }

      const hwrapH = hwrapRef.current?.offsetHeight || Math.round(1.4 * vh);

      // Horizon Glow transition between Hero and Pinned Stats (#about)
      const e = (hwrapH - scrollY) / vh - 0.42;

      const drawnEdge = e > 0.12 ? e : -0.03 + 0.15 * Math.exp((e - 0.12) / 0.15);
      const glowOpacity = 1 - easeInOutQuad(clamp((-0.12 - e) / 0.4));
      if (hzEl) {
        if (scrollY <= 4 || glowOpacity < 0.002 || e > 1.04) {
          hzEl.style.display = 'none';
        } else {
          const Rx = Math.max(0.75 * vw, 0.9 * vh);
          const Ry = 0.72 * vh;
          const centerY = drawnEdge * vh - Ry;
          hzEl.style.display = 'block';
          hzEl.style.opacity = `${glowOpacity}`;
          hzEl.style.background = `radial-gradient(${Rx.toFixed(1)}px ${Ry.toFixed(1)}px at 50% ${centerY.toFixed(1)}px, rgba(255,255,255,0) 0px, rgba(238,242,255,0) ${(0.985 * Rx).toFixed(1)}px, rgba(214,224,255,0.6) ${(1.0 * Rx).toFixed(1)}px, #9fb2ff ${(1.06 * Rx).toFixed(1)}px, #5a80ff ${(1.14 * Rx).toFixed(1)}px, #2f63ff ${(1.236 * Rx).toFixed(1)}px, #5a80ff ${(1.32 * Rx).toFixed(1)}px, #a9bcff ${(1.42 * Rx).toFixed(1)}px, #dfe6ff ${(1.53 * Rx).toFixed(1)}px, #ffffff ${(1.65 * Rx).toFixed(1)}px)`;
        }
      }

      if (heroEl) {
        heroEl.style.visibility = e < -0.06 ? 'hidden' : 'visible';
      }

      const k = clamp((0.95 - e) / 0.42);
      if (copyRef.current) {
        copyRef.current.style.opacity = `${1 - k}`;
        copyRef.current.style.transform = `translateY(${(-4.2 * k).toFixed(3)}vh)`;
      }
      if (previewRef.current) {
        previewRef.current.style.opacity = `${1 - k}`;
        previewRef.current.style.transform = `translateY(${(-2.8 * k).toFixed(3)}vh) scale(${(1 - 0.024 * k).toFixed(4)})`;
      }

      if (heroRevealDone) {
        const j =
          k > 0 && k < 1
            ? (((Math.floor(k * 16) * 9301 + 49297) % 233280) / 233280 - 0.5)
            : 0;
        const wipePct = (k * k * 100).toFixed(2);
        hlLinesRef.current.forEach((ln, idx) => {
          if (!ln) return;
          if (k <= 0.001) {
            ln.style.transform = '';
            ln.style.textShadow = '';
            ln.style.clipPath = '';
          } else {
            const o = j * 0.09 * (idx % 2 === 0 ? 1 : -1);
            ln.style.transform = `translateX(${o.toFixed(4)}em)`;
            ln.style.textShadow = `${(-1.6 * o).toFixed(4)}em 0 0 rgba(47,99,255,${(0.7 * k + 0.15).toFixed(3)}), ${(0.8 * o).toFixed(4)}em 0 0 rgba(17,17,17,0.25)`;
            ln.style.clipPath = `inset(0 ${wipePct}% 0 0)`;
          }
        });
      }
    };

    let rafLoopId = 0;
    const loop = () => {
      updateFrameForScroll(window.scrollY);
      rafLoopId = requestAnimationFrame(loop);
    };
    rafLoopId = requestAnimationFrame(loop);

    const onResize = () => {
      updateUnitsAndLayout();
      updateFrameForScroll(window.scrollY);
    };
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.clearTimeout(failsafeTimer);
      if (rafLoopId) cancelAnimationFrame(rafLoopId);
      window.removeEventListener('resize', onResize);
      observers.forEach(o => o.disconnect());
      root.classList.remove('m-port', 'm-land', 'm-stats-stack', 'm-hp', 'sticky', 'js-anim', 'anim-done');
      root.style.removeProperty('--uc');
      root.style.removeProperty('--uv');
      root.style.removeProperty('--us');
      root.style.removeProperty('--u');
    };
  }, []);

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    if (id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleRouteLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    navigate(href);
  };

  const previewFaq = FAQ_ITEMS.slice(0, 4);

  return (
    <div className="kv-page bg-[#ffffff] text-[#111111]">
      {/* Unified Pinned Top Bar */}
      <PublicHeader
        currentPath="/"
        isAuthenticated={isAuthenticated}
        onScrollTop={e => scrollToSection(e, 'top')}
      />

      {/* SECTION 1: INTERACTIVE WORKSPACE HERO */}
      <div className="kv-hwrap" ref={hwrapRef}>
        <section id="top" className="kv-hero" ref={heroRef}>
          <div className="kv-hero-shell max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8">
            <div className="kv-hero-grid grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-10 items-center">
              <div className="kv-copy lg:col-span-5" ref={copyRef}>
                <div className="kv-overline kv-ent" ref={overlineRef}>
                  ЕДИНАЯ СЕТЬ СКЛАДОВ
                </div>

                <h1 className="kv-hl">
                  <span
                    className="kv-ln kv-ent"
                    ref={el => {
                      hlLinesRef.current[0] = el;
                    }}
                  >
                    ПОРЯДОК В СМЕНАХ
                  </span>
                  <span
                    className="kv-ln kv-ent"
                    ref={el => {
                      hlLinesRef.current[1] = el;
                    }}
                  >
                    И ЗАРПЛАТЕ СКЛАДА
                  </span>
                  <span
                    className="kv-ln kv-ent"
                    ref={el => {
                      hlLinesRef.current[2] = el;
                    }}
                  >
                    БЕЗ EXCEL И ЧАТОВ
                  </span>
                </h1>

                <p className="kv-lede kv-ent" ref={ledeRef}>
                  Облачный сервис для складов, фулфилмента и ПВЗ в России и СНГ: графики, выход на смену по QR и GPS, табель и расчёт ФОТ в одном кабинете.
                </p>

                <div className="kv-btns kv-ent" ref={btnsRef}>
                  <a
                    href="/register"
                    onClick={e => {
                      trackAnalyticsEvent('trial_cta_click', { placement: 'hero' });
                      handleRouteLink(e, '/register');
                    }}
                    className="kv-btn-primary"
                  >
                    7 ДНЕЙ БЕСПЛАТНО
                  </a>
                  <a
                    href="/demo"
                    onClick={e => {
                      trackAnalyticsEvent('demo_open', { from: 'hero' });
                      handleRouteLink(e, '/demo');
                    }}
                    className="kv-btn-outline"
                  >
                    ОТКРЫТЬ ДЕМО
                  </a>
                </div>

                <div className="kv-trust kv-ent" ref={trustRef}>
                  <span>7 дней без привязки карты</span>
                  <span aria-hidden="true">·</span>
                  <span>Запуск за 10 минут</span>
                  <span aria-hidden="true">·</span>
                  <span>От 1 900 ₽/мес</span>
                </div>
              </div>

              <div className="kv-preview-col lg:col-span-7 kv-ent" ref={previewRef}>
                <HeroWorkspacePreview />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* HORIZON GLOW TRANSITION */}
      <div className="kv-hz" ref={hzRef} aria-hidden="true" />

      {/* SECTION 2: PINNED STATS & ABOUT (#about) — Animated Numbers + Warehouse Photo */}
      <section id="about" className="kv-stats" ref={statsSectionRef}>
        <div className="kv-pin">
          <div className="kv-ph" ref={photoBoxRef}>
            <i
              style={{
                backgroundImage: `url("${warehouseAboutImg}")`,
              }}
              role="img"
              aria-label="Современный складской комплекс и рабочая зона комплектации заказов"
            />
          </div>

          <h2 className="kv-big">
            <span
              className="kv-ln kv-ent"
              ref={el => {
                bigLinesRef.current[0] = el;
              }}
            >
              КОНТРОЛЬ
            </span>
            <span
              className="kv-ln kv-ent"
              ref={el => {
                bigLinesRef.current[1] = el;
              }}
            >
              СМЕНЫ.
            </span>
            <span
              className="kv-ln kv-ent"
              ref={el => {
                bigLinesRef.current[2] = el;
              }}
            >
              ПРОЗРАЧНЫЙ
            </span>
            <span
              className="kv-ln kv-ent"
              ref={el => {
                bigLinesRef.current[3] = el;
              }}
            >
              РЕЗУЛЬТАТ.
            </span>
          </h2>
        </div>

        <div className="kv-col">
          <div className="kv-intro kv-ent" ref={introRef}>
            <p>
              Когда графики, чекины и расчёт ставок собраны в единой системе, каждый склад и пункт выдачи в России и СНГ работает без ручных таблиц и споров о выплатах.
            </p>
            <p>
              От утренней отметки на проходной по QR и GPS до готовой ведомости в Excel — <BrandWord /> заменяет разрозненные таблицы и чаты одним понятным контуром.
            </p>
            <div className="kv-intro-links">
              <a
                href="#audience"
                onClick={e => scrollToSection(e, 'audience')}
                className="kv-intro-link"
              >
                Кому подходит
              </a>
              <a
                href="#why-skladin"
                onClick={e => scrollToSection(e, 'why-skladin')}
                className="kv-intro-link"
              >
                Было и стало
              </a>
              <a
                href="#services"
                onClick={e => scrollToSection(e, 'services')}
                className="kv-intro-link"
              >
                3 шага запуска
              </a>
              <a
                href="#tariffs"
                onClick={e => scrollToSection(e, 'tariffs')}
                className="kv-intro-link"
              >
                Тарифы
              </a>
            </div>
          </div>

          <ul className="kv-nums">
            {STATS_LIST.map((stat, idx) => (
              <li
                key={stat.id}
                className="kv-stat-li kv-ent"
                ref={el => {
                  statLiRefs.current[idx] = el;
                }}
              >
                <div
                  className="kv-stat-n kv-ent"
                  ref={el => {
                    statNumRefs.current[idx] = el;
                  }}
                >
                  {stat.initialText}
                </div>
                <div className="kv-stat-c">{stat.caption}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* SECTION 3+: FOR WHOM, WHY SKLADIN (BEFORE/AFTER), 3 STEPS + SCREENS, TARIFFS, FAQ & FOOTER */}
      <div className="kv-after-track">
        {/* Audience Segments & Dual Roles */}
        <section id="audience" className="py-16 sm:py-24 bg-[#fafcff] border-b border-[#e2e8f8]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2f63ff]">Для кого система</div>
              <h2 className="text-2xl sm:text-4xl font-bold text-[#111111] tracking-tight text-balance">
                Кому подходит <BrandWord /> и какие боли снимает
              </h2>
              <p className="text-sm sm:text-base text-[#5d6270] leading-relaxed">
                Сервис создан под сменную работу в России и СНГ — одинаково удобно для одного ПВЗ, фулфилмент-центра и сети из 30 складов.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {AUDIENCE_SEGMENTS.map(seg => {
                const Icon = seg.icon;
                return (
                  <div
                    key={seg.id}
                    className="bg-white border border-[#d9dbe0] rounded-lg p-6 flex flex-col justify-between space-y-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#2f63ff]">{seg.num}</span>
                        <Icon className="w-5 h-5 text-[#2f63ff]" />
                      </div>
                      <h3 className="text-lg font-bold text-[#111111]">{seg.title}</h3>
                      <p className="text-sm text-[#5d6270] leading-relaxed">{seg.subtitle}</p>
                    </div>
                    <ul className="space-y-2 pt-4 border-t border-[#e5e7eb] text-xs sm:text-sm text-[#111111]">
                      {seg.points.map(point => (
                        <li key={point} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            {/* Dual Role Split: Manager vs Employee */}
            <div className="bg-white border border-[#d9dbe0] rounded-lg grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#e5e7eb]">
              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-[#2f63ff] shrink-0" />
                  <h3 className="text-lg font-bold text-[#111111]">Что получает руководитель и собственник</h3>
                </div>
                <ul className="space-y-2.5 text-sm text-[#2d313b]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                    <span>Утром в одном окне видно, все ли точки открылись и кто вышел на линию</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                    <span>Исключены отметки из дома и задвоение смен за одну дату</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                    <span>Готовый табель, расчёт ФОТ, экономика точек и ежедневная сводка в Telegram</span>
                  </li>
                </ul>
              </div>

              <div className="p-6 sm:p-8 space-y-4">
                <div className="flex items-center gap-2.5">
                  <UserCheck className="w-5 h-5 text-[#2f63ff] shrink-0" />
                  <h3 className="text-lg font-bold text-[#111111]">Что получает сотрудник и старший смены</h3>
                </div>
                <ul className="space-y-2.5 text-sm text-[#2d313b]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                    <span>Понятный календарь смен в смартфоне и быстрая отметка по QR без очередей</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                    <span>Удобная передача смены коллеге через биржу подмен и указание пожеланий</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                    <span>Прозрачное начисление за каждую смену, ночные часы и статус старшего в реальном времени</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Why SKLADIN: Before vs After + Trust Signals */}
        <section id="why-skladin" className="py-16 sm:py-24 bg-[#ffffff] border-b border-[#e5e7eb]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-3xl space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2f63ff]">Почему выбирают нас</div>
              <h2 className="text-2xl sm:text-4xl font-bold text-[#111111] tracking-tight text-balance">
                Вместо таблиц и рабочих чатов — единый порядок
              </h2>
              <p className="text-sm sm:text-base text-[#5d6270] leading-relaxed">
                Большинство складов и ПВЗ переходят в <BrandWord /> с Excel и переписок в мессенджерах. Вот что меняется с первого дня работы:
              </p>
            </div>

            <div className="bg-white border border-[#d9dbe0] rounded-lg overflow-hidden divide-y divide-[#e5e7eb]">
              <div className="hidden md:grid md:grid-cols-12 bg-[#f7f9ff] px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-[#5d6270]">
                <div className="col-span-3">Процесс</div>
                <div className="col-span-4">Было: Excel и чаты</div>
                <div className="col-span-5 text-[#2f63ff]">Стало: SKLADIN</div>
              </div>
              {BEFORE_AFTER_ROWS.map(row => (
                <div key={row.topic} className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 px-5 sm:px-6 py-4 sm:py-5 items-start">
                  <div className="md:col-span-3 font-bold text-sm text-[#111111]">{row.topic}</div>
                  <div className="md:col-span-4 text-xs sm:text-sm text-[#5d6270] leading-relaxed">
                    <span className="md:hidden font-semibold text-[#111111] block mb-0.5">Было:</span>
                    {row.before}
                  </div>
                  <div className="md:col-span-5 text-xs sm:text-sm font-medium text-[#111111] leading-relaxed flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5 hidden md:block" />
                    <div>
                      <span className="md:hidden font-semibold text-[#2f63ff] block mb-0.5">Стало в SKLADIN:</span>
                      {row.after}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Adjacent Trust & Security Proof */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  icon: Lock,
                  title: 'Изоляция данных каждой компании',
                  desc: 'Организация работает в закрытом контуре: ваши склады, сотрудники, табель и финансы полностью отделены от других клиентов.',
                },
                {
                  icon: Users,
                  title: 'Живое демо без регистрации',
                  desc: 'Откройте реальный интерфейс руководителя и сотрудника в браузере в один клик — без звонков менеджера и привязки карты.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Данные не сгорают после триала',
                  desc: 'Если через 7 дней подписка ещё не оплачена, история смен и выгрузка табеля в Excel остаются вам доступны в режиме чтения.',
                },
              ].map(card => {
                const Icon = card.icon;
                return (
                  <div key={card.title} className="p-6 bg-[#f7f9ff] border border-[#dce4f8] rounded-lg space-y-2">
                    <Icon className="w-5 h-5 text-[#2f63ff]" />
                    <h3 className="font-bold text-base text-[#111111]">{card.title}</h3>
                    <p className="text-xs sm:text-sm text-[#5d6270] leading-relaxed">{card.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works (3 Steps) + Mobile QR Check-in Flow */}
        <section id="services" className="py-16 sm:py-24 bg-[#fafcff] border-b border-[#e2e8f8]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#2f63ff]">Как устроена работа на складе</div>
                <h2 className="text-2xl sm:text-4xl font-bold text-[#111111] tracking-tight text-balance">
                  Отметка со смартфона, QR-проходная и 3 шага запуска
                </h2>
              </div>
              <a
                href="/features"
                onClick={e => handleRouteLink(e, '/features')}
                className="text-sm font-semibold text-[#2f63ff] hover:underline whitespace-nowrap shrink-0"
              >
                Все 9 модулей подробно →
              </a>
            </div>

            <div className="bg-white border border-[#d9dbe0] rounded-lg grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#e5e7eb]">
              {[
                {
                  num: '01.',
                  title: 'Создайте точки и QR-пропуск',
                  desc: 'Добавьте склады или ПВЗ, задайте радиус геозоны и распечатайте готовый QR-код для входа на смену.',
                },
                {
                  num: '02.',
                  title: 'Назначьте команду и график',
                  desc: 'Выберите сменные или почасовые ставки, заполните график по шаблонам и откройте биржу подмен.',
                },
                {
                  num: '03.',
                  title: 'Контролируйте выходы и ФОТ',
                  desc: 'Следите за явкой онлайн, получайте сводку в Telegram и выгружайте готовую ведомость в Excel (.xlsx).',
                },
              ].map(step => (
                <div key={step.num} className="p-6 space-y-2.5">
                  <div className="font-mono text-xs font-bold text-[#2f63ff]">{step.num}</div>
                  <h3 className="text-base sm:text-lg font-bold text-[#111111]">{step.title}</h3>
                  <p className="text-xs sm:text-sm text-[#5d6270] leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>

            <MobileQrCheckinShowcase />
          </div>
        </section>

        {/* Tariffs & Period Discount Calculator */}
        <section id="tariffs" className="py-16 sm:py-24 bg-[#f7f9ff] border-b border-[#e2e8f8]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2f63ff]">
                Тарифы <BrandWord />
              </div>
              <h2 className="text-2xl sm:text-4xl font-bold text-[#111111] tracking-tight text-balance">
                Выберите масштаб под вашу сеть складов
              </h2>
            </div>
            <TariffSection showComparisonTable={false} />
          </div>
        </section>

        {/* FAQ Preview & Final CTA */}
        <section className="py-16 sm:py-20 bg-[#ffffff]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-4 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#2f63ff]">Частые вопросы</div>
                <h2 className="text-2xl font-bold text-[#111111]">Ответы перед запуском</h2>
                <p className="text-sm text-[#5d6270]">
                  Коротко о работе с несколькими складами, правилах пробного периода и сохранности данных.
                </p>
                <a
                  href="/faq"
                  onClick={e => handleRouteLink(e, '/faq')}
                  className="inline-block text-sm font-semibold text-[#2f63ff] hover:underline pt-1"
                >
                  Открыть все вопросы →
                </a>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {previewFaq.map(q => (
                  <div key={q.id} className="p-5 bg-[#f7f9ff] border border-[#dce4f8] rounded-lg space-y-2">
                    <h3 className="text-sm font-bold text-[#111111]">{q.question}</h3>
                    <p className="text-xs text-[#5d6270] leading-relaxed">{q.answer}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#111111] text-white rounded-lg p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                  Запустите учёт смен и зарплаты в <BrandWord /> уже сегодня
                </h2>
                <p className="text-sm sm:text-base text-neutral-300">
                  Зарегистрируйтесь как руководитель, создайте организацию и пользуйтесь системой бесплатно 7 дней.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 shrink-0">
                <a
                  href="/register"
                  onClick={e => {
                    trackAnalyticsEvent('trial_cta_click', { placement: 'final_cta' });
                    handleRouteLink(e, '/register');
                  }}
                  className="min-h-[48px] px-6 py-3 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white font-semibold text-sm rounded-full inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <span>Попробовать 7 дней бесплатно</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="/demo"
                  onClick={e => handleRouteLink(e, '/demo')}
                  className="min-h-[48px] px-6 py-3 bg-transparent hover:bg-white hover:text-[#111111] text-white border border-white/70 font-semibold text-sm rounded-full inline-flex items-center justify-center whitespace-nowrap transition-colors"
                >
                  Открыть демо
                </a>
              </div>
            </div>
          </div>
        </section>

        <PublicFooter
          siteConfig={siteConfig}
          isAuthenticated={isAuthenticated}
          onScrollTop={e => scrollToSection(e, 'top')}
        />
      </div>
    </div>
  );
};
