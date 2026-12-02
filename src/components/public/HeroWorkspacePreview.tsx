import React, { useState } from 'react';
import { navigate } from '../../utils/router';
import { trackAnalyticsEvent } from '../../config/site';
import { BrandLogo } from '../common/BrandLogo';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CalendarHeart,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  LayoutDashboard,
  MapPin,
  QrCode,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';

type PreviewRole = 'manager' | 'employee';
type ManagerTabId = 'today' | 'schedule' | 'swaps' | 'payroll' | 'staff' | 'warehouses';
type EmployeeTabId = 'shift' | 'calendar' | 'emp_swaps' | 'availability';

interface NavTabItem<T extends string> {
  id: T;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MANAGER_TABS: NavTabItem<ManagerTabId>[] = [
  { id: 'today', label: 'Сводка дня', group: 'Ежедневно', icon: LayoutDashboard },
  { id: 'schedule', label: 'График смен', group: 'Ежедневно', icon: CalendarDays },
  { id: 'swaps', label: 'Биржа смен', group: 'Ежедневно', icon: ArrowLeftRight },
  { id: 'payroll', label: 'Зарплата и ФОТ', group: 'Учёт и финансы', icon: Wallet },
  { id: 'staff', label: 'Сотрудники', group: 'Сеть', icon: Users },
  { id: 'warehouses', label: 'Склады и QR', group: 'Сеть', icon: Building2 },
];

const EMPLOYEE_TABS: NavTabItem<EmployeeTabId>[] = [
  { id: 'shift', label: 'Моя смена', group: 'Смена', icon: Clock },
  { id: 'calendar', label: 'Календарь и доход', group: 'Смена', icon: CalendarDays },
  { id: 'emp_swaps', label: 'Биржа подмен', group: 'Команда', icon: ArrowLeftRight },
  { id: 'availability', label: 'Пожелания', group: 'Команда', icon: CalendarHeart },
];

const WEEKLY_BARS = [
  { day: 'Пн', plan: 16, fact: 16 },
  { day: 'Вт', plan: 16, fact: 15 },
  { day: 'Ср', plan: 17, fact: 17 },
  { day: 'Чт', plan: 16, fact: 16 },
  { day: 'Пт', plan: 18, fact: 18 },
  { day: 'Сб', plan: 16, fact: 17 },
];

export const HeroWorkspacePreview: React.FC = () => {
  const [role, setRole] = useState<PreviewRole>('manager');
  const [managerTab, setManagerTab] = useState<ManagerTabId>('today');
  const [employeeTab, setEmployeeTab] = useState<EmployeeTabId>('shift');
  const [swapApproved, setSwapApproved] = useState(false);
  const [empCheckedOut, setEmpCheckedOut] = useState(false);
  const [empClaimedSwap, setEmpClaimedSwap] = useState(false);

  const handleOpenDemo = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    trackAnalyticsEvent('demo_open', { from: 'hero_preview_card', role });
    navigate('/demo');
  };

  const activeTitle =
    role === 'manager'
      ? MANAGER_TABS.find(t => t.id === managerTab)?.label || 'Сводка дня'
      : EMPLOYEE_TABS.find(t => t.id === employeeTab)?.label || 'Моя смена';

  const renderManagerView = () => {
    switch (managerTab) {
      case 'today':
        return (
          <div className="space-y-3">
            {/* Weekly Attendance Chart */}
            <div className="bg-[#f7f9ff] border border-[#e2e8f8] rounded-xl p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-[#5d6270]">Явка и смены за неделю</div>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="text-xl font-bold font-mono tabular-nums text-[#111111]">99 смен</span>
                    <span className="text-xs font-semibold text-[#2f63ff]">98% по графику</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[#5d6270]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#a9bcff] inline-block" />
                    План
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#2f63ff] inline-block" />
                    Факт
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-6 gap-2 sm:gap-3 items-end h-[72px] px-1">
                {WEEKLY_BARS.map(item => (
                  <div key={item.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="flex items-end gap-1 h-[52px]">
                      <div
                        className="w-2.5 sm:w-3 rounded-t-sm bg-[#a9bcff]"
                        style={{ height: `${Math.round((item.plan / 18) * 100)}%` }}
                        title={`План (${item.day}): ${item.plan}`}
                      />
                      <div
                        className="w-2.5 sm:w-3 rounded-t-sm bg-[#2f63ff]"
                        style={{ height: `${Math.round((item.fact / 18) * 100)}%` }}
                        title={`Факт (${item.day}): ${item.fact}`}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-[#5d6270]">{item.day}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 2 KPI Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white border border-[#e5e7eb] rounded-xl p-3">
                <div className="flex items-center justify-between text-[11px] text-[#5d6270]">
                  <span>Вышли сегодня</span>
                  <Clock className="w-3.5 h-3.5 text-[#2f63ff]" />
                </div>
                <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#111111]">
                  14 / 15
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#2f63ff]">Все склады открыты вовремя</div>
              </div>

              <div className="bg-white border border-[#e5e7eb] rounded-xl p-3">
                <div className="flex items-center justify-between text-[11px] text-[#5d6270]">
                  <span>ФОТ за месяц</span>
                  <Wallet className="w-3.5 h-3.5 text-[#2f63ff]" />
                </div>
                <div className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#111111]">
                  412 500 ₽
                </div>
                <div className="mt-0.5 text-[11px] text-[#5d6270]">Часы, ночи и старшие</div>
              </div>
            </div>

            {/* Recent Check-ins Table */}
            <div className="bg-white border border-[#e5e7eb] rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#e5e7eb] flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111111]">Последние отметки Check-in</span>
                <span className="text-[11px] text-[#5d6270]">Без дублей · QR + GPS</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-[#f7f9ff] text-[#5d6270] border-b border-[#e5e7eb]">
                    <tr>
                      <th className="py-1.5 px-3 font-medium">Объект</th>
                      <th className="py-1.5 px-2 font-medium">Сотрудник</th>
                      <th className="py-1.5 px-2 font-medium">Смена</th>
                      <th className="py-1.5 px-3 font-medium text-right">Время</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2ff] font-mono tabular-nums">
                    <tr>
                      <td className="py-1.5 px-3 font-semibold text-[#2f63ff]">СК-01</td>
                      <td className="py-1.5 px-2 font-sans text-[#111111] font-medium">Алексей Смирнов</td>
                      <td className="py-1.5 px-2 font-sans text-[#5d6270]">Старший · 12ч</td>
                      <td className="py-1.5 px-3 text-right text-[#111111]">08:55</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3 font-semibold text-[#2f63ff]">СК-02</td>
                      <td className="py-1.5 px-2 font-sans text-[#111111] font-medium">Мария Козлова</td>
                      <td className="py-1.5 px-2 font-sans text-[#5d6270]">Полная · 12ч</td>
                      <td className="py-1.5 px-3 text-right text-[#111111]">09:00</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3 font-semibold text-[#2f63ff]">СК-03</td>
                      <td className="py-1.5 px-2 font-sans text-[#111111] font-medium">Дмитрий Волков</td>
                      <td className="py-1.5 px-2 font-sans text-[#5d6270]">Подмена · 12ч</td>
                      <td className="py-1.5 px-3 text-right text-[#111111]">09:02</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );

      case 'schedule':
        return (
          <div className="space-y-3">
            <div className="bg-[#f7f9ff] border border-[#e2e8f8] rounded-xl p-3 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold text-[#111111]">График смен 2/2 · Склад Север</div>
                <div className="text-[11px] text-[#5d6270] mt-0.5">Защита от двойной записи на разные объекты</div>
              </div>
              <span className="font-mono text-[11px] font-semibold text-emerald-700">Без накладок</span>
            </div>

            <div className="bg-white border border-[#e5e7eb] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left font-mono tabular-nums">
                  <thead className="bg-[#f7f9ff] text-[#5d6270] font-sans border-b border-[#e5e7eb]">
                    <tr>
                      <th className="py-2 px-3">Сотрудник</th>
                      <th className="py-2 px-2 text-center">Пн</th>
                      <th className="py-2 px-2 text-center">Вт</th>
                      <th className="py-2 px-2 text-center">Ср</th>
                      <th className="py-2 px-2 text-center">Чт</th>
                      <th className="py-2 px-2 text-center">Пт</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2ff]">
                    {[
                      { name: 'А. Смирнов', slots: ['12ч', '12ч', '—', '—', '12ч'] },
                      { name: 'М. Козлова', slots: ['—', '—', '8ч', '12ч', '—'] },
                      { name: 'Д. Волков', slots: ['Ночь', 'Ночь', '—', '—', 'Ночь'] },
                      { name: 'И. Громов', slots: ['8ч', '—', '12ч', 'Обмен', '12ч'] },
                    ].map(row => (
                      <tr key={row.name}>
                        <td className="py-2 px-3 font-sans font-medium text-[#111111] whitespace-nowrap">{row.name}</td>
                        {row.slots.map((s, idx) => (
                          <td
                            key={idx}
                            className={`py-2 px-2 text-center font-semibold ${
                              s === '—'
                                ? 'text-[#a9bcff]'
                                : s === 'Обмен'
                                ? 'text-amber-700'
                                : s === 'Ночь'
                                ? 'text-[#111111]'
                                : 'text-[#2f63ff]'
                            }`}
                          >
                            {s}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#5d6270] px-1">
              <span>Автогенерация 2/2, 3/3, 5/2 + пожелания</span>
              <span className="font-semibold text-[#111111]">Опубликовано команде</span>
            </div>
          </div>
        );

      case 'swaps':
        return (
          <div className="space-y-3">
            <div className="bg-white border border-[#e5e7eb] rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#111111]">Чт · СК-01 · Дневная смена 12ч</span>
                <span className={`font-semibold text-[11px] ${swapApproved ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {swapApproved ? 'Подтверждено' : 'Ожидает руководителя'}
                </span>
              </div>
              <div className="text-[11px] text-[#5d6270] space-y-1">
                <div>
                  Запросил: <strong className="text-[#111111]">Алексей Смирнов</strong> (Комплектация)
                </div>
                <div>
                  Откликнулся на замену: <strong className="text-[#2f63ff]">Илья Громов</strong>
                </div>
              </div>
              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSwapApproved(v => !v)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    swapApproved
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-[#2f63ff] hover:bg-[#1f4fe0] text-white'
                  }`}
                >
                  {swapApproved ? 'Замена утверждена ✓' : 'Утвердить замену'}
                </button>
              </div>
            </div>

            <div className="bg-[#f7f9ff] border border-[#e2e8f8] rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#111111]">Сб · СК-02 · Ночная 12ч</span>
                <span className="text-[11px] font-semibold text-[#2f63ff]">Открыта на бирже</span>
              </div>
              <div className="text-[11px] text-[#5d6270]">
                Передал смену: Дмитрий Волков · Видно сотрудникам объекта СК-02
              </div>
            </div>
          </div>
        );

      case 'payroll':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="bg-[#f7f9ff] border border-[#e2e8f8] rounded-xl p-2.5">
                <div className="text-[10px] text-[#5d6270]">Итого ФОТ</div>
                <div className="font-mono tabular-nums font-bold text-sm text-[#111111] mt-0.5">412 500 ₽</div>
              </div>
              <div className="bg-[#f7f9ff] border border-[#e2e8f8] rounded-xl p-2.5">
                <div className="text-[10px] text-[#5d6270]">Отработано</div>
                <div className="font-mono tabular-nums font-bold text-sm text-[#111111] mt-0.5">1 180 ч</div>
              </div>
              <div className="bg-[#f7f9ff] border border-[#e2e8f8] rounded-xl p-2.5">
                <div className="text-[10px] text-[#5d6270]">Ведомость</div>
                <div className="font-semibold text-xs text-[#2f63ff] mt-1 inline-flex items-center gap-1">
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Excel .xlsx
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#e5e7eb] rounded-xl overflow-hidden">
              <table className="w-full text-[11px] text-left">
                <thead className="bg-[#f7f9ff] text-[#5d6270] border-b border-[#e5e7eb]">
                  <tr>
                    <th className="py-2 px-3 font-medium">Сотрудник</th>
                    <th className="py-2 px-2 font-medium text-right">Ставка</th>
                    <th className="py-2 px-2 font-medium text-right">Часы</th>
                    <th className="py-2 px-3 font-medium text-right">К выплате</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2ff] font-mono tabular-nums">
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium text-[#111111]">Алексей Смирнов</td>
                    <td className="py-2 px-2 text-right text-[#5d6270]">400 ₽/ч</td>
                    <td className="py-2 px-2 text-right">154 ч</td>
                    <td className="py-2 px-3 text-right font-bold text-[#111111]">64 600 ₽</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium text-[#111111]">Мария Козлова</td>
                    <td className="py-2 px-2 text-right text-[#5d6270]">3 500 ₽/см</td>
                    <td className="py-2 px-2 text-right">15 см</td>
                    <td className="py-2 px-3 text-right font-bold text-[#111111]">52 500 ₽</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-sans font-medium text-[#111111]">Дмитрий Волков</td>
                    <td className="py-2 px-2 text-right text-[#5d6270]">420 ₽/ч</td>
                    <td className="py-2 px-2 text-right">132 ч</td>
                    <td className="py-2 px-3 text-right font-bold text-[#111111]">58 940 ₽</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'staff':
        return (
          <div className="bg-white border border-[#e5e7eb] rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#e5e7eb] flex items-center justify-between text-xs">
              <span className="font-semibold text-[#111111]">Штат сети · 15 активных</span>
              <span className="text-[11px] text-[#2f63ff] font-semibold">Ставки и объекты</span>
            </div>
            <div className="divide-y divide-[#eef2ff] text-[11px]">
              {[
                { name: 'Алексей Смирнов', role: 'Старший кладовщик · СК-01', rate: '400 ₽/ч + доплата' },
                { name: 'Мария Козлова', role: 'Сборщик заказов · СК-01, СК-02', rate: '3 500 ₽/смена' },
                { name: 'Илья Громов', role: 'Подработчик · Все склады', rate: '350 ₽/ч' },
                { name: 'Дмитрий Волков', role: 'Водитель погрузчика · СК-03', rate: '420 ₽/ч + ночь' },
              ].map(emp => (
                <div key={emp.name} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-[#111111]">{emp.name}</div>
                    <div className="text-[#5d6270]">{emp.role}</div>
                  </div>
                  <div className="font-mono tabular-nums font-semibold text-[#111111] whitespace-nowrap">
                    {emp.rate}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'warehouses':
        return (
          <div className="space-y-2.5">
            {[
              { code: 'СК-01', title: 'Склад Север (Фулфилмент)', zones: '4 зоны · Приёмка, Сборка, Отгрузка', radius: '300 м' },
              { code: 'СК-02', title: 'ПВЗ Южный (Выдача и возвраты)', zones: '2 зоны · Выдача, Приёмка', radius: '150 м' },
              { code: 'СК-03', title: 'Хаб Запад (Кросс-докинг)', zones: '3 зоны · Сортировка, Погрузка', radius: '350 м' },
            ].map(wh => (
              <div key={wh.code} className="bg-white border border-[#e5e7eb] rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#2f63ff]">{wh.code}</span>
                    <span className="font-semibold text-[#111111] truncate">{wh.title}</span>
                  </div>
                  <div className="text-[11px] text-[#5d6270] truncate">{wh.zones}</div>
                </div>
                <div className="text-right shrink-0 space-y-0.5 text-[10px] font-mono">
                  <div className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <QrCode className="w-3 h-3" />
                    QR активен
                  </div>
                  <div className="text-[#5d6270] flex items-center justify-end gap-1">
                    <MapPin className="w-3 h-3 text-[#2f63ff]" />
                    {wh.radius}
                  </div>
                </div>
              </div>
            ))}
          </div>
        );
    }
  };

  const renderEmployeeView = () => {
    switch (employeeTab) {
      case 'shift':
        return (
          <div className="space-y-3">
            <div className="bg-[#f7f9ff] border border-[#e2e8f8] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#111111]">Сегодня · Склад Север (СК-01)</span>
                <span className={`font-semibold ${empCheckedOut ? 'text-[#5d6270]' : 'text-emerald-700'}`}>
                  {empCheckedOut ? 'Смена закрыта' : 'На линии'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums text-xs">
                <div className="bg-white border border-[#e5e7eb] rounded-lg p-2.5">
                  <div className="font-sans text-[10px] text-[#5d6270]">Check-in / Участок</div>
                  <div className="font-bold text-[#111111] mt-0.5">08:55 · Сборка</div>
                </div>
                <div className="bg-white border border-[#e5e7eb] rounded-lg p-2.5">
                  <div className="font-sans text-[10px] text-[#5d6270]">
                    {empCheckedOut ? 'Чистые часы (-60м)' : 'Начислено (прогноз)'}
                  </div>
                  <div className="font-bold text-[#2f63ff] mt-0.5">
                    {empCheckedOut ? '11.0 ч · 4 400 ₽' : '4 400 ₽ · 12ч'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  QR-метка подтверждена · GPS 38 м
                </span>
                <button
                  type="button"
                  onClick={() => setEmpCheckedOut(v => !v)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                    empCheckedOut
                      ? 'bg-white border border-[#d9dbe0] text-[#111111]'
                      : 'bg-[#111111] text-white hover:bg-[#2a2d36]'
                  }`}
                >
                  {empCheckedOut ? 'Показать открытую смену' : 'Завершить (Check-out)'}
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#e5e7eb] rounded-xl p-3 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-[#111111]">Защита от повторного чекина</div>
                <div className="text-[11px] text-[#5d6270]">Только 1 активная отметка на дату без дублей</div>
              </div>
              <ShieldCheck className="w-4 h-4 text-[#2f63ff] shrink-0" />
            </div>
          </div>
        );

      case 'calendar':
        return (
          <div className="space-y-3">
            <div className="bg-white border border-[#e5e7eb] rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-[11px] text-[#5d6270]">Начислено за месяц</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[#111111]">48 300 ₽</div>
                </div>
                <div className="text-right text-[11px] font-mono tabular-nums">
                  <div className="text-[#5d6270]">Цель: 60 000 ₽</div>
                  <div className="font-semibold text-[#2f63ff]">80% · ~3 смены</div>
                </div>
              </div>
              <div className="h-2 bg-[#eef2ff] rounded-full overflow-hidden">
                <div className="h-full bg-[#2f63ff] rounded-full w-4/5" />
              </div>
            </div>

            <div className="bg-white border border-[#e5e7eb] rounded-xl divide-y divide-[#eef2ff] text-[11px] font-mono tabular-nums">
              {[
                { date: '12 ноя · Вт', info: 'СК-01 · 11.0 ч · QR+GPS', pay: '+4 400 ₽' },
                { date: '11 ноя · Пн', info: 'СК-01 · 11.0 ч · Старший', pay: '+4 900 ₽' },
                { date: '08 ноя · Пт', info: 'СК-02 · Ночь 11.0 ч', pay: '+5 100 ₽' },
              ].map(row => (
                <div key={row.date} className="px-3.5 py-2 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-[#111111]">{row.date}</span>
                    <span className="font-sans text-[#5d6270] ml-2">{row.info}</span>
                  </div>
                  <span className="font-bold text-emerald-700">{row.pay}</span>
                </div>
              ))}
            </div>
          </div>
        );

      case 'emp_swaps':
        return (
          <div className="space-y-3">
            <div className="bg-white border border-[#e5e7eb] rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#111111]">Сб, 16 ноя · СК-01 · 12ч</span>
                <span className="font-mono tabular-nums font-bold text-[#2f63ff]">+4 400 ₽</span>
              </div>
              <div className="text-[11px] text-[#5d6270]">
                Передаёт смену: Мария Козлова · Участок: Комплектация
              </div>
              <button
                type="button"
                onClick={() => setEmpClaimedSwap(v => !v)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  empClaimedSwap
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#2f63ff] hover:bg-[#1f4fe0] text-white'
                }`}
              >
                {empClaimedSwap ? 'Заявка отправлена руководителю ✓' : 'Взять смену на подмену'}
              </button>
            </div>
            <div className="bg-[#f7f9ff] border border-[#e2e8f8] rounded-xl p-3 text-[11px] text-[#5d6270]">
              После подтверждения руководителем смена сразу попадёт в ваш календарь и расчёт ФОТ.
            </div>
          </div>
        );

      case 'availability':
        return (
          <div className="space-y-2.5 text-[11px]">
            {[
              { dates: '20–21 ноя', type: 'Выходной / отгул', status: 'Одобрено', ok: true },
              { dates: '25 ноя', type: 'Предпочтительная дневная 12ч', status: 'На проверке', ok: false },
            ].map(item => (
              <div key={item.dates} className="bg-white border border-[#e5e7eb] rounded-xl p-3 flex items-center justify-between">
                <div>
                  <div className="font-mono font-bold text-[#111111]">{item.dates}</div>
                  <div className="text-[#5d6270] mt-0.5">{item.type}</div>
                </div>
                <span className={`font-semibold ${item.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        );
    }
  };

  const tabs = role === 'manager' ? MANAGER_TABS : EMPLOYEE_TABS;
  const groups = Array.from(new Set(tabs.map(t => t.group)));

  return (
    <div className="relative">
      {/* Subtle Cobalt Ambient Backdrop matching SKLADIN palette */}
      <div
        className="pointer-events-none absolute -inset-4 sm:-inset-6 rounded-3xl opacity-80"
        style={{
          background:
            'radial-gradient(65% 65% at 55% 45%, rgba(169, 188, 255, 0.35) 0%, rgba(238, 242, 255, 0.55) 55%, rgba(255, 255, 255, 0) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Interactive Workspace Window */}
      <div className="relative bg-white border border-[#d9dbe0] rounded-2xl shadow-[0_20px_50px_-18px_rgba(47,99,255,0.18),0_4px_16px_-8px_rgba(17,17,17,0.08)] overflow-hidden">
        {/* Top Switcher Bar inside Preview */}
        <div className="px-3.5 sm:px-4 py-2.5 bg-[#f7f9ff] border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo className="w-5 h-5 shrink-0" />
            <span className="text-xs font-bold text-[#111111] truncate">Сеть «Север»</span>
            <span className="text-[#a9bcff]" aria-hidden="true">·</span>
            <span className="text-[11px] text-[#5d6270] hidden sm:inline">3 склада</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Role Segmented Toggle */}
            <div className="inline-flex items-center bg-[#eef2ff] border border-[#d9dbe0] rounded-lg p-0.5" role="tablist" aria-label="Выбор роли в превью">
              <button
                type="button"
                role="tab"
                aria-selected={role === 'manager'}
                onClick={() => setRole('manager')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  role === 'manager'
                    ? 'bg-white text-[#111111] shadow-2xs'
                    : 'text-[#5d6270] hover:text-[#111111]'
                }`}
              >
                Руководитель
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'employee'}
                onClick={() => setRole('employee')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  role === 'employee'
                    ? 'bg-white text-[#111111] shadow-2xs'
                    : 'text-[#5d6270] hover:text-[#111111]'
                }`}
              >
                Сотрудник
              </button>
            </div>

            <a
              href="/demo"
              onClick={handleOpenDemo}
              title="Открыть интерактивное демо"
              aria-label="Открыть интерактивное демо"
              className="w-7 h-7 rounded-md bg-white border border-[#d9dbe0] flex items-center justify-center text-[#111111] hover:border-[#2f63ff] hover:text-[#2f63ff] transition-colors shrink-0"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Mobile/Compact Horizontal Tab Bar (< sm) */}
        <div className="sm:hidden px-3 py-2 bg-white border-b border-[#e5e7eb] flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const active = (role === 'manager' ? managerTab : employeeTab) === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  role === 'manager'
                    ? setManagerTab(tab.id as ManagerTabId)
                    : setEmployeeTab(tab.id as EmployeeTabId)
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#f0f5ff] text-[#2f63ff] border border-[#c7dbff]'
                    : 'text-[#5d6270] hover:text-[#111111] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Desktop Split inside Window: Left Mini-Sidebar + Content */}
        <div className="grid grid-cols-1 sm:grid-cols-12">
          {/* Left Mini-Sidebar (mirrors ManagerDashboard collapsible sidebar) */}
          <aside className="hidden sm:flex sm:col-span-4 lg:col-span-4 bg-[#fafcff] border-r border-[#e5e7eb] p-3 flex-col justify-between">
            <div className="space-y-3">
              {groups.map(groupName => (
                <div key={groupName} className="space-y-0.5">
                  <div className="px-2 py-1 text-[10px] font-semibold text-[#5d6270] tracking-wide">
                    {groupName}
                  </div>
                  {tabs
                    .filter(t => t.group === groupName)
                    .map(tab => {
                      const Icon = tab.icon;
                      const active = (role === 'manager' ? managerTab : employeeTab) === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() =>
                            role === 'manager'
                              ? setManagerTab(tab.id as ManagerTabId)
                              : setEmployeeTab(tab.id as EmployeeTabId)
                          }
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-white text-[#111111] font-semibold border border-[#d9dbe0] shadow-2xs'
                              : 'text-[#5d6270] hover:text-[#111111] hover:bg-white/70 font-medium border border-transparent'
                          }`}
                        >
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#2f63ff]' : 'text-[#5d6270]'}`}
                          />
                          <span className="truncate">{tab.label}</span>
                        </button>
                      );
                    })}
                </div>
              ))}
            </div>

            <div className="pt-3 mt-3 border-t border-[#e5e7eb] px-2 flex items-center justify-between text-[10px] text-[#5d6270]">
              <span>{role === 'manager' ? 'Кабинет начальника' : 'Кабинет сотрудника'}</span>
              <span className="font-mono font-semibold text-[#2f63ff]">
                {role === 'manager' ? '3 склада' : 'СК-01'}
              </span>
            </div>
          </aside>

          {/* Right Workspace Pane */}
          <div className="sm:col-span-8 lg:col-span-8 p-3.5 sm:p-4 flex flex-col justify-between bg-white min-h-[370px]">
            <div className="space-y-3">
              {/* Breadcrumb Bar */}
              <div className="flex items-center justify-between text-xs pb-1 border-b border-[#f0f2f6]">
                <div className="flex items-center gap-1.5 text-[#5d6270]">
                  <span>Главная</span>
                  <span>/</span>
                  <span className="font-semibold text-[#111111]">{activeTitle}</span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-[#5d6270]">
                  09:15 · МСК
                </span>
              </div>

              {role === 'manager' ? renderManagerView() : renderEmployeeView()}
            </div>

            {/* Bottom Interactive Hint & Demo Link */}
            <div className="pt-3 mt-3 border-t border-[#e5e7eb] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#5d6270]">
                Переключайте разделы {role === 'manager' ? 'и роли' : 'меню'}, чтобы посмотреть экран
              </span>
              <a
                href="/demo"
                onClick={handleOpenDemo}
                className="inline-flex items-center gap-1 font-semibold text-[#2f63ff] hover:underline whitespace-nowrap"
              >
                <span>Открыть демо</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
