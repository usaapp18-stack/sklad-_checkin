import React, { useState } from 'react';
import {
  BellRing,
  Camera,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  MapPin,
  QrCode,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';

interface FieldStepSpec {
  id: string;
  num: string;
  title: string;
  shortLabel: string;
  desc: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FIELD_STEPS: FieldStepSpec[] = [
  {
    id: 'qr_scan',
    num: '01.',
    title: 'Сканирование QR на проходной',
    shortLabel: 'QR-метка',
    desc: 'Сотрудник открывает SKLADIN на обычном смартфоне и наводит камеру на печатную QR-карточку на входе склада. Покупка турникетов СКУД не нужна.',
    badge: 'Без покупки оборудования',
    icon: QrCode,
  },
  {
    id: 'gps_check',
    num: '02.',
    title: 'Проверка GPS-радиуса (до 300 м)',
    shortLabel: 'GPS-геозона',
    desc: 'Приложение автоматически сверяет координаты телефона с адресом объекта по формуле Хаверсина. Отметка из дома или по дороге не пройдёт.',
    badge: 'Точность до 1 метра',
    icon: MapPin,
  },
  {
    id: 'zone_shift',
    num: '03.',
    title: 'Выбор рабочего участка и смены',
    shortLabel: 'Зона и смена',
    desc: 'Работник указывает зону склада (Приёмка, Комплектация, Упаковка, Отгрузка) и тип смены (12ч, Ночь, 8ч, Подработка) — ставка фиксируется сразу.',
    badge: 'Не более 1 чекина в день',
    icon: Smartphone,
  },
  {
    id: 'checkout',
    num: '04.',
    title: 'Check-out и автовычет перерыва',
    shortLabel: 'Check-out',
    desc: 'В конце смены сотрудник отмечает уход и выбирает длительность перерыва (0, 30, 60 или 90 мин). Система считает чистые часы и сумму к выплате.',
    badge: 'Прозрачное начисление',
    icon: Clock,
  },
  {
    id: 'telegram_excel',
    num: '05.',
    title: 'Сводка в Telegram и табель Excel',
    shortLabel: 'Отчёт и .xlsx',
    desc: 'Подтверждённая отметка сразу попадает руководителю: в утренний отчёт в Telegram и в готовый табель для выгрузки в Excel одним кликом.',
    badge: 'Готово к выдаче ФОТ',
    icon: FileSpreadsheet,
  },
];

const WAREHOUSE_ZONES = ['Приёмка', 'Комплектация', 'Упаковка', 'Отгрузка'];
const BREAK_OPTIONS = [0, 30, 60, 90];

export const MobileQrCheckinShowcase: React.FC = () => {
  const [activeStepId, setActiveStepId] = useState<string>('qr_scan');
  const [selectedZone, setSelectedZone] = useState<string>('Комплектация');
  const [breakMinutes, setBreakMinutes] = useState<number>(60);

  const activeStep = FIELD_STEPS.find(s => s.id === activeStepId) || FIELD_STEPS[0];
  const netHours = ((12 * 60 - breakMinutes) / 60).toFixed(1);
  const shiftPay = Math.round(Number(netHours) * 350);

  const renderPhoneScreen = () => {
    switch (activeStepId) {
      case 'qr_scan':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#111111]">Пропуск на смену</span>
              <span className="font-mono text-[#2f63ff] font-semibold">Шаг 1 / 3</span>
            </div>

            {/* Simulated QR Scanner Frame */}
            <div className="relative bg-[#111111] rounded-xl p-4 text-white flex flex-col items-center justify-center space-y-3 overflow-hidden">
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#a9bcff]">
                <Camera className="w-3.5 h-3.5" />
                <span>КАМЕРА · СК-СЕВЕР</span>
              </div>

              <div className="relative w-28 h-28 bg-white rounded-lg p-2.5 flex items-center justify-center">
                {/* Crisp decorative QR matrix SVG */}
                <svg viewBox="0 0 64 64" className="w-full h-full text-[#111111]" aria-hidden="true">
                  <rect x="4" y="4" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="4" />
                  <rect x="10" y="10" width="6" height="6" fill="currentColor" />
                  <rect x="42" y="4" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="4" />
                  <rect x="48" y="10" width="6" height="6" fill="currentColor" />
                  <rect x="4" y="42" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="4" />
                  <rect x="10" y="48" width="6" height="6" fill="currentColor" />
                  <rect x="28" y="8" width="6" height="6" fill="currentColor" />
                  <rect x="28" y="20" width="6" height="10" fill="currentColor" />
                  <rect x="8" y="28" width="10" height="6" fill="currentColor" />
                  <rect x="24" y="34" width="14" height="6" fill="currentColor" />
                  <rect x="44" y="28" width="12" height="6" fill="currentColor" />
                  <rect x="30" y="44" width="8" height="14" fill="currentColor" />
                  <rect x="44" y="42" width="14" height="6" fill="currentColor" />
                  <rect x="46" y="52" width="10" height="6" fill="currentColor" />
                </svg>
                <div className="absolute inset-x-1 top-1/2 h-0.5 bg-[#2f63ff]" />
              </div>

              <div className="text-[11px] font-mono text-emerald-400 font-semibold">
                Код распознан: СК-СЕВЕР
              </div>
            </div>

            <div className="p-2.5 bg-[#f7f9ff] border border-[#dce4f8] rounded-lg text-[11px] text-[#5d6270]">
              Печатная карточка QR формируется в кабинете начальника за 1 клик для каждого склада.
            </div>
          </div>
        );

      case 'gps_check':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#111111]">Геоверификация</span>
              <span className="font-mono text-emerald-700 font-semibold">Допуск пройден</span>
            </div>

            <div className="bg-[#f7f9ff] border border-[#d9dbe0] rounded-xl p-4 flex flex-col items-center text-center space-y-2.5">
              <div className="w-24 h-24 rounded-full border-2 border-dashed border-[#2f63ff]/50 bg-[#eef2ff] flex items-center justify-center relative">
                <div className="w-12 h-12 rounded-full bg-white border border-[#2f63ff] flex items-center justify-center shadow-2xs">
                  <MapPin className="w-5 h-5 text-[#2f63ff]" />
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-[#111111]">Склад Север · Проходная</div>
                <div className="text-[11px] font-mono tabular-nums text-[#2f63ff] font-semibold mt-0.5">
                  Расстояние: 38 м (лимит 300 м)
                </div>
              </div>
            </div>

            <div className="p-2.5 bg-white border border-[#e5e7eb] rounded-lg flex items-center gap-2 text-[11px] text-[#111111]">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>При попытке отметиться вне радиуса чекин блокируется.</span>
            </div>
          </div>
        );

      case 'zone_shift':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#111111]">Параметры смены</span>
              <span className="font-mono text-[#2f63ff] font-semibold">СК-СЕВЕР</span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-[#5d6270]">Выберите рабочий участок:</div>
              <div className="grid grid-cols-2 gap-1.5">
                {WAREHOUSE_ZONES.map(z => {
                  const active = selectedZone === z;
                  return (
                    <button
                      key={z}
                      type="button"
                      onClick={() => setSelectedZone(z)}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#f7f9ff] text-[#111111] border-[#d9dbe0] hover:border-[#2f63ff]'
                      }`}
                    >
                      {z}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 bg-[#f7f9ff] border border-[#dce4f8] rounded-xl space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5d6270]">Тип смены:</span>
                <span className="font-semibold text-[#111111]">Дневная (12ч)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5d6270]">Участок:</span>
                <span className="font-semibold text-[#2f63ff]">{selectedZone}</span>
              </div>
              <div className="flex justify-between font-mono tabular-nums pt-1 border-t border-[#e2e8f8]">
                <span className="font-sans text-[#5d6270]">Ставка:</span>
                <span className="font-bold text-[#111111]">350 ₽/час</span>
              </div>
            </div>
          </div>
        );

      case 'checkout':
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#111111]">Завершение смены</span>
              <span className="font-mono tabular-nums text-[#5d6270]">08:55 → 20:55</span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-[#5d6270]">Длительность перерыва (выберите):</div>
              <div className="grid grid-cols-4 gap-1.5 font-mono tabular-nums">
                {BREAK_OPTIONS.map(mins => {
                  const active = breakMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setBreakMinutes(mins)}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#2f63ff] text-white border-[#2f63ff]'
                          : 'bg-white text-[#111111] border-[#d9dbe0] hover:border-[#2f63ff]'
                      }`}
                    >
                      {mins}м
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 bg-[#f7f9ff] border border-[#dce4f8] rounded-xl space-y-1.5 font-mono tabular-nums text-xs">
              <div className="flex justify-between">
                <span className="font-sans text-[#5d6270]">Чистое время:</span>
                <span className="font-bold text-[#111111]">{netHours} ч</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-[#5d6270]">Начислено за смену:</span>
                <span className="font-bold text-[#2f63ff]">{shiftPay.toLocaleString('ru-RU')} ₽</span>
              </div>
            </div>
          </div>
        );

      case 'telegram_excel':
      default:
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#111111]">Сводка и выгрузка</span>
              <span className="text-emerald-700 font-semibold">Синхронизировано</span>
            </div>

            <div className="p-3 bg-[#f7f9ff] border border-[#dce4f8] rounded-xl space-y-2 text-[11px]">
              <div className="flex items-center gap-1.5 font-semibold text-[#111111]">
                <BellRing className="w-3.5 h-3.5 text-[#2f63ff]" />
                <span>Уведомление в Telegram руководителю</span>
              </div>
              <div className="bg-white border border-[#e5e7eb] rounded-lg p-2.5 text-[#2d313b] leading-relaxed font-mono text-[10px]">
                СК-СЕВЕР · Смена открыта<br />
                Алексей Смирнов (Комплектация)<br />
                08:55 МСК · QR ✓ · GPS 38 м ✓
              </div>
            </div>

            <div className="p-2.5 bg-white border border-[#d9dbe0] rounded-lg flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#111111]">Ведомость табеля и ФОТ</span>
              <span className="font-mono font-semibold text-[#2f63ff] inline-flex items-center gap-1">
                <FileSpreadsheet className="w-3.5 h-3.5" />
                .xlsx готов
              </span>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="bg-white border border-[#d9dbe0] rounded-lg overflow-hidden shadow-xs">
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#e5e7eb]">
        {/* Left: 5 Interactive Steps of Field Control */}
        <div className="lg:col-span-6 p-5 sm:p-7 space-y-2">
          <div className="pb-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#2f63ff]">
              Работа на точке со смартфона
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-[#111111] mt-1">
              Как сотрудник отмечается по QR и GPS за 15 секунд
            </h3>
          </div>

          <div className="divide-y divide-[#eef2ff]">
            {FIELD_STEPS.map(step => {
              const Icon = step.icon;
              const active = step.id === activeStepId;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStepId(step.id)}
                  className={`w-full text-left py-3.5 px-3 rounded-lg transition-colors cursor-pointer flex items-start gap-3 ${
                    active ? 'bg-[#f7f9ff]' : 'hover:bg-[#fafcff]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                      active
                        ? 'bg-[#2f63ff] text-white border-[#2f63ff]'
                        : 'bg-white text-[#5d6270] border-[#d9dbe0]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#2f63ff]">{step.num}</span>
                      <span className={`text-sm font-bold ${active ? 'text-[#111111]' : 'text-[#2d313b]'}`}>
                        {step.title}
                      </span>
                    </div>
                    <p className="text-xs text-[#5d6270] leading-relaxed">{step.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Smartphone Frame + Active Step Verification Telemetry */}
        <div className="lg:col-span-6 p-5 sm:p-8 bg-[#f7f9ff] flex flex-col items-center justify-center space-y-5">
          {/* Compact Mobile Device Frame */}
          <div className="w-full max-w-[340px] bg-[#111111] rounded-3xl p-2.5 shadow-[0_18px_40px_-16px_rgba(17,17,17,0.35)]">
            <div className="bg-white rounded-[20px] overflow-hidden">
              {/* Top Phone Status Strip */}
              <div className="px-4 py-2.5 bg-[#0c2766] text-white flex items-center justify-between text-[11px]">
                <span className="font-bold tracking-wide">SKLADIN · Сотрудник</span>
                <span className="font-mono tabular-nums text-[#a9bcff]">08:55 МСК</span>
              </div>

              {/* Screen Content */}
              <div className="p-4">{renderPhoneScreen()}</div>
            </div>
          </div>

          <div className="w-full max-w-[340px] flex items-center justify-between text-xs text-[#5d6270] px-1">
            <span className="inline-flex items-center gap-1.5 text-[#111111] font-semibold">
              <CheckCircle2 className="w-4 h-4 text-[#2f63ff]" />
              {activeStep.badge}
            </span>
            <span className="font-mono text-[11px]">
              Шаг {activeStep.num.replace('.', '')} из 05
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
