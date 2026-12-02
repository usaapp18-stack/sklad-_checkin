import React, { useState } from 'react';
import {
  BillingPeriodMonths,
  TARIFF_COMPARISON_ROWS,
  TariffId,
  formatLocationsWord,
  formatRub,
} from '../../config/tariffs';
import { useLivePricing } from '../../hooks/useLivePricing';
import { trackAnalyticsEvent } from '../../config/site';
import { navigate, savePlanSelectionHint } from '../../utils/router';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';

interface TariffSectionProps {
  showComparisonTable?: boolean;
}

const SHARED_INCLUSIONS = [
  'Все 9 модулей (QR/GPS, графики, биржа, табель, ФОТ, Excel, Telegram)',
  '7 дней бесплатного доступа без привязки карты',
  'Данные и выгрузка в Excel сохраняются после триала',
];

export const TariffSection: React.FC<TariffSectionProps> = ({ showComparisonTable = true }) => {
  const { plans, planById, periods, discounts, calculatePrice } = useLivePricing();
  const [period, setPeriod] = useState<BillingPeriodMonths>(3);

  const handleSelectPlan = (tariffId: TariffId) => {
    savePlanSelectionHint(tariffId, period);
    trackAnalyticsEvent('tariff_select', { tariff: tariffId, period_months: period });
    navigate(`/register?plan=${tariffId}&period=${period}`);
  };

  return (
    <div className="space-y-8">
      {/* Unified Header: Shared Inclusions + Period Selector */}
      <div className="space-y-4">
        <div className="p-4 sm:px-5 sm:py-4 bg-white border border-[#dce4f8] rounded-lg space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2f63ff]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Включено в каждый тариф без доплат</span>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs sm:text-sm text-[#111111]">
            {SHARED_INCLUSIONS.map(item => (
              <li key={item} className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                <span className="leading-snug">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white border border-[#d9dbe0] rounded-lg">
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-[#111111]">Выберите период оплаты</div>
            <div className="text-xs text-[#5d6270]">
              При оплате за 3, 6 или 12 месяцев скидка {discounts[3]}%, {discounts[6]}% или {discounts[12]}% применяется автоматически
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-1.5 bg-[#f7f9ff] p-1 rounded-md border border-[#d9dbe0]">
            {periods.map(p => {
              const active = period === p.months;
              return (
                <button
                  key={p.months}
                  type="button"
                  onClick={() => {
                    setPeriod(p.months);
                    trackAnalyticsEvent('billing_period_switch', { period_months: p.months });
                  }}
                  className={`min-h-[40px] px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5 ${
                    active
                      ? 'bg-[#111111] text-white'
                      : 'text-[#2d313b] hover:text-[#111111] hover:bg-white'
                  }`}
                >
                  <span>{p.shortLabel}</span>
                  {p.discountPercent > 0 && (
                    <span className={`font-mono text-[11px] ${active ? 'text-[#a9bcff]' : 'text-emerald-700'}`}>
                      −{p.discountPercent}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3 Tariff Cards — Focused strictly on plan differences */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
        {plans.map(plan => {
          const calc = calculatePrice(plan.id, period);
          const annualPreview = calculatePrice(plan.id, 12);
          const perStaffMonthly = Math.round(calc.effectiveMonthlyRub / Math.max(1, plan.maxStaff));

          return (
            <div
              key={plan.id}
              className={`bg-white rounded-lg border p-6 sm:p-7 flex flex-col justify-between gap-6 ${
                plan.recommended ? 'border-[#2f63ff] ring-1 ring-[#2f63ff]' : 'border-[#d9dbe0]'
              }`}
            >
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xl font-bold text-[#111111]">{plan.name}</h3>
                    {plan.recommended && (
                      <span className="text-xs font-semibold text-[#2f63ff]">Оптимальный выбор</span>
                    )}
                  </div>
                  <p className="text-sm text-[#5d6270] leading-relaxed">{plan.subtitle}</p>
                </div>

                {/* Price Block */}
                <div className="pt-4 border-t border-[#e5e7eb] space-y-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    {calc.discountPercent > 0 && (
                      <span className="text-base font-mono tabular-nums text-[#5d6270] line-through">
                        {formatRub(calc.monthlyPriceRub)}
                      </span>
                    )}
                    <span className="text-3xl font-bold font-mono tabular-nums text-[#111111]">
                      {formatRub(calc.effectiveMonthlyRub)}
                    </span>
                    <span className="text-xs text-[#5d6270]">/ мес</span>
                  </div>

                  {calc.months > 1 ? (
                    <div className="text-xs font-mono tabular-nums text-[#2d313b]">
                      {formatRub(calc.finalPriceRub)} за {calc.months} мес
                      <span className="text-emerald-700 font-semibold ml-1.5">
                        · экономия {formatRub(calc.savingsRub)}
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-[#5d6270]">
                      При оплате за год —{' '}
                      <span className="font-mono tabular-nums font-semibold text-[#111111]">
                        {formatRub(annualPreview.effectiveMonthlyRub)}/мес
                      </span>{' '}
                      (−{discounts[12]}%)
                    </div>
                  )}
                </div>

                {/* Plan-Specific Scale & Limits */}
                <ul className="space-y-2.5 pt-2 text-sm text-[#111111]">
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-[#2f63ff] shrink-0" />
                    <span>
                      До <strong className="font-mono tabular-nums">{plan.maxLocations}</strong>{' '}
                      {formatLocationsWord(plan.maxLocations)}
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-[#2f63ff] shrink-0" />
                    <span>
                      До <strong className="font-mono tabular-nums">{plan.maxStaff}</strong> сотрудников
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="w-4 h-4 text-[#2f63ff] shrink-0" />
                    <span className="text-[#2d313b]">
                      ~<strong className="font-mono tabular-nums text-[#111111]">{formatRub(perStaffMonthly)}</strong>{' '}
                      / сотрудник при полной загрузке
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#2f63ff] shrink-0 mt-0.5" />
                    <span className="text-[#5d6270]">{plan.scaleNote}</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan.id)}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                  plan.recommended
                    ? 'bg-[#2f63ff] hover:bg-[#1f4fe0] text-white'
                    : 'bg-[#111111] hover:bg-[#2a2d36] text-white'
                }`}
              >
                <span>
                  {plan.recommended ? 'Выбрать Бизнес — 7 дней бесплатно' : 'Попробовать 7 дней бесплатно'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Transparent Comparison Table */}
      {showComparisonTable && (
        <div className="bg-white border border-[#d9dbe0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e5e7eb]">
            <h3 className="text-base font-bold text-[#111111]">Сравнение тарифов по параметрам</h3>
            <p className="text-xs text-[#5d6270] mt-0.5">
              Все базовые модули SKLADIN доступны на каждом тарифе — тарифы отличаются масштабом по количеству объектов и сотрудников
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-[#f7f9ff] text-[#5d6270] border-b border-[#d9dbe0]">
                <tr>
                  <th className="py-3 px-5 font-semibold">Параметр</th>
                  <th className="py-3 px-4 font-bold text-[#111111]">Старт</th>
                  <th className="py-3 px-4 font-bold text-[#2f63ff]">Бизнес</th>
                  <th className="py-3 px-4 font-bold text-[#111111]">Максимум</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {TARIFF_COMPARISON_ROWS.map(row => (
                  <tr key={row.id}>
                    <td className="py-3 px-5 font-medium text-[#111111]">{row.label}</td>
                    {(['start', 'business', 'maximum'] as const).map(tid => {
                      const val =
                        row.id === 'locations'
                          ? `До ${planById[tid].maxLocations}`
                          : row.id === 'staff'
                          ? `До ${planById[tid].maxStaff}`
                          : row.values[tid];
                      return (
                        <td key={tid} className="py-3 px-4 text-[#2d313b]">
                          {val === true ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <Check className="w-4 h-4" />
                              <span>Включено</span>
                            </span>
                          ) : (
                            <span className="font-mono tabular-nums font-semibold text-[#111111]">{val}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
