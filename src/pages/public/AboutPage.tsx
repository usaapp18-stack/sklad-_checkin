import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  Headphones,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { BrandWord } from '../../components/common/BrandLogo';
import { PUBLIC_SITE_CONFIG, PublicSiteConfig, trackAnalyticsEvent } from '../../config/site';
import { navigate } from '../../utils/router';

export const AboutPage: React.FC = () => {
  const [siteConfig, setSiteConfig] = useState<PublicSiteConfig>(PUBLIC_SITE_CONFIG);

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

  const legalDisplayName =
    siteConfig.legalEntityName && siteConfig.legalEntityName !== 'SKLADIN'
      ? siteConfig.legalEntityName
      : 'ООО «СКЛАДИН» (укажите юридическое лицо)';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-14">
      {/* Header / Company Intro */}
      <section className="space-y-4 max-w-3xl">
        <div className="text-xs font-bold uppercase tracking-wider text-[#2f63ff]">
          О компании и сервисе <BrandWord />
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold text-[#111111] tracking-tight text-balance">
          Платформа для порядка в сменах и зарплате склада в России и СНГ
        </h1>
        <p className="text-base text-[#5d6270] leading-relaxed">
          <BrandWord /> — технологический сервис для владельцев и руководителей складов, фулфилмент-центров, распределительных хабов и сетей ПВЗ. Мы помогаем перевести учёт явки, графики смен и расчёт ФОТ из разрозненных таблиц и чатов в одну понятную систему.
        </p>
      </section>

      {/* 3 Pillars of Who We Are & How We Build */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            num: '01.',
            icon: Building2,
            title: 'Фокус на сменной логистике',
            desc: 'Продукт построен вокруг реальных сценариев ПВЗ, дарксторов и складов: смены 2/2 и 3/3, ночные доплаты, старшие смены и учёт подработчиков.',
          },
          {
            num: '02.',
            icon: Globe,
            title: 'Работаем для России и СНГ',
            desc: 'Облачный доступ с любого смартфона или компьютера без локальных серверов и дорогого СКУД-оборудования — от одной точки до сети из 30 объектов.',
          },
          {
            num: '03.',
            icon: Lock,
            title: 'Изоляция данных компаний',
            desc: 'Каждая организация работает в отдельном контуре с изоляцией складов, сотрудников, табеля и финансовых расчётов от других клиентов.',
          },
        ].map(card => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="bg-white border border-[#d9dbe0] rounded-lg p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#2f63ff]">{card.num}</span>
                <Icon className="w-5 h-5 text-[#2f63ff]" />
              </div>
              <h2 className="text-lg font-bold text-[#111111]">{card.title}</h2>
              <p className="text-sm text-[#5d6270] leading-relaxed">{card.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Support, Launch & Transparent Rules */}
      <section className="bg-[#f7f9ff] border border-[#dce4f8] rounded-lg p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#2f63ff]">
          <ShieldCheck className="w-4 h-4" />
          <span>Как мы работаем с клиентами</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-[#5d6270] leading-relaxed">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#111111]">
              <Headphones className="w-4 h-4 text-[#2f63ff] shrink-0" />
              <h3 className="font-bold">Сопровождение и быстрый старт</h3>
            </div>
            <p>
              Запуск первой точки занимает около 10 минут: вы добавляете склад, печатаете QR-пропуск и задаёте ставки. Если нужна помощь с переносом графика или расчётом под вашу сеть — команда поддержки подскажет по заявке в разделе «Контакты».
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#111111]">
              <CheckCircle2 className="w-4 h-4 text-[#2f63ff] shrink-0" />
              <h3 className="font-bold">Честные условия и сохранность истории</h3>
            </div>
            <p>
              Все 9 рабочих модулей доступны с первого дня на любом тарифе. Даже если после 7-дневного триала вы не успели продлить подписку, история смен не удаляется — кабинет остаётся в режиме чтения и экспорта в Excel.
            </p>
          </div>
        </div>
      </section>

      {/* Template Legal Entity & Trust Details */}
      <section className="bg-white border border-[#d9dbe0] rounded-lg p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e5e7eb] pb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#2f63ff]" />
            <h2 className="text-lg font-bold text-[#111111]">Реквизиты и официальная работа</h2>
          </div>
          <span className="text-xs font-medium text-[#5d6270]">Оплата по счёту для ООО и ИП · Карта · СБП</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs sm:text-sm">
          <dl className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[#f0f2f6] pb-2">
              <dt className="text-[#5d6270]">Наименование компании</dt>
              <dd className="font-semibold text-[#111111] sm:text-right">{legalDisplayName}</dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[#f0f2f6] pb-2">
              <dt className="text-[#5d6270]">ИНН / КПП</dt>
              <dd className="font-mono tabular-nums text-[#111111] sm:text-right">0000000000 / 000000000</dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5d6270]">ОГРН / ОГРНИП</dt>
              <dd className="font-mono tabular-nums text-[#111111] sm:text-right">0000000000000</dd>
            </div>
          </dl>

          <dl className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[#f0f2f6] pb-2">
              <dt className="text-[#5d6270]">География сервиса</dt>
              <dd className="font-semibold text-[#111111] sm:text-right">Россия и страны СНГ</dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1 border-b border-[#f0f2f6] pb-2">
              <dt className="text-[#5d6270]">Адрес (офис / юр. адрес)</dt>
              <dd className="text-[#111111] sm:text-right">г. Москва (укажите город и адрес)</dd>
            </div>
            <div className="flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#5d6270]">Поддержка клиентов</dt>
              <dd className="font-mono tabular-nums text-[#111111] sm:text-right">
                {siteConfig.contactEmail || 'Пн–Пт 09:00–19:00 МСК'}
              </dd>
            </div>
          </dl>
        </div>

        {!siteConfig.hasRealContacts && (
          <p className="text-xs text-[#5d6270] pt-1">
            Шаблонные реквизиты подготовлены для быстрой замены на ваши фактические данные юридического лица или ИП перед запуском рекламы.
          </p>
        )}
      </section>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <a
          href="/register"
          onClick={e => {
            e.preventDefault();
            trackAnalyticsEvent('trial_cta_click', { placement: 'about_page' });
            navigate('/register');
          }}
          className="min-h-[44px] px-6 py-2.5 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white font-semibold text-sm rounded-full inline-flex items-center gap-2 transition-colors"
        >
          <span>Начать 7 дней бесплатно</span>
          <ArrowRight className="w-4 h-4" />
        </a>
        <a
          href="/demo"
          onClick={e => {
            e.preventDefault();
            trackAnalyticsEvent('demo_open', { from: 'about_page' });
            navigate('/demo');
          }}
          className="min-h-[44px] px-6 py-2.5 bg-white hover:bg-[#f7f9ff] text-[#111111] border border-[#d9dbe0] font-semibold text-sm rounded-full inline-flex items-center transition-colors"
        >
          Открыть демо
        </a>
        <a
          href="/contacts"
          onClick={e => {
            e.preventDefault();
            navigate('/contacts');
          }}
          className="min-h-[44px] px-6 py-2.5 bg-white hover:bg-[#f7f9ff] text-[#111111] border border-[#d9dbe0] font-semibold text-sm rounded-full inline-flex items-center transition-colors"
        >
          Связаться с командой
        </a>
      </div>
    </div>
  );
};
