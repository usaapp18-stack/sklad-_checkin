import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PlatformRole } from '../../types';
import {
  AdminSectionId,
  TARIFF_LABELS,
  PAYMENT_METHOD_LABELS,
  formatDateRu,
  formatDateTimeRu,
  formatRubCompact,
} from './adminUtils';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  CreditCard,
  Loader2,
  Send,
  Users,
} from 'lucide-react';

interface AdminOverviewTabProps {
  platformRole: PlatformRole;
  refreshNonce: number;
  onNavigateSection: (sec: AdminSectionId) => void;
}

interface OverviewPayload {
  kpis: {
    totalClients: number;
    totalOrganizations: number;
    activePaidSubscriptions: number;
    activeTrials: number;
    expiredReadonly: number;
    totalRevenueRub: number;
    monthRevenueRub: number;
    pendingOrders: number;
    openTickets: number;
    unreadTickets: number;
  };
  tariffDistribution: Array<{ id: string; name: string; count: number; color: string }>;
  expiringSoon: Array<{
    subscriptionId: string;
    organizationId: string;
    organizationName: string;
    ownerName: string;
    ownerEmail: string;
    tariffId: string;
    status: string;
    endsAt: string;
  }>;
  recentOrders: Array<{
    id: string;
    organizationName: string;
    tariffId: string;
    periodMonths: number;
    amountRub: number;
    paymentMethod: string;
    status: string;
    invoiceNumber?: string | null;
    createdAt: string;
  }>;
  telegramStatus: {
    configured: boolean;
    hasToken: boolean;
    hasChatId: boolean;
  };
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  platformRole,
  refreshNonce,
  onNavigateSection,
}) => {
  const { apiFetch } = useApp();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tgBusy, setTgBusy] = useState<'test' | 'report' | null>(null);
  const [tgNotice, setTgNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/overview');
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка загрузки сводки');
        return;
      }
      setData(json);
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview, refreshNonce]);

  const handleTelegramAction = async (kind: 'test' | 'report') => {
    setTgBusy(kind);
    setTgNotice(null);
    try {
      const res = await apiFetch(`/api/admin/telegram/${kind}`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setTgNotice({ ok: false, text: json?.error?.message || 'Ошибка Telegram API' });
        return;
      }
      setTgNotice({ ok: true, text: json.message || 'Готово' });
    } catch {
      setTgNotice({ ok: false, text: 'Ошибка сети при обращении к Telegram API' });
    } finally {
      setTgBusy(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="p-8 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md flex items-center justify-center gap-2 text-xs text-[#5d6270]">
        <Loader2 className="w-4 h-4 animate-spin text-[#2f63ff]" />
        <span>Загрузка сводки платформы...</span>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!data) return null;

  const { kpis, tariffDistribution, expiringSoon, recentOrders, telegramStatus } = data;
  const canUseTelegram = ['super_admin', 'admin', 'manager'].includes(platformRole);

  // SVG Donut calculation
  const totalDist = tariffDistribution.reduce((acc, item) => acc + item.count, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[#111111]">Обзор платформы SKLADIN</h1>
          <p className="text-xs text-[#5d6270]">
            Сводка по клиентам, активным подпискам, оплатам и обращениям в поддержку
          </p>
        </div>
      </div>

      {/* Urgent Unread Tickets Banner */}
      {kpis.unreadTickets > 0 && (
        <button
          type="button"
          onClick={() => onNavigateSection('support')}
          className="w-full text-left p-4 bg-[#eef2ff] border border-[#2f63ff] rounded-md flex items-center justify-between gap-4 hover:bg-[#e5ecff] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <AlertTriangle className="w-5 h-5 text-[#2f63ff] shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#111111]">
                Нерассмотренные обращения в поддержку:{' '}
                <span className="font-mono tabular-nums text-[#2f63ff]">{kpis.unreadTickets}</span>
              </div>
              <div className="text-xs text-[#5d6270]">
                Нажмите, чтобы перейти во входящие сообщения и ответить клиентам
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2f63ff] shrink-0">
            <span>Открыть</span>
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d6270]">
            <span>Клиентов (руководителей)</span>
            <Users className="w-4 h-4 text-[#2f63ff]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
            {kpis.totalClients}
          </div>
          <div className="text-[11px] text-[#5d6270] font-mono tabular-nums">
            Организаций: {kpis.totalOrganizations}
          </div>
        </div>

        <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d6270]">
            <span>Активные платные подписки</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
            {kpis.activePaidSubscriptions}
          </div>
          <div className="text-[11px] text-[#5d6270] font-mono tabular-nums">
            На триале: {kpis.activeTrials} · Чтение: {kpis.expiredReadonly}
          </div>
        </div>

        <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d6270]">
            <span>Выручка за месяц</span>
            <CreditCard className="w-4 h-4 text-[#2f63ff]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
            {formatRubCompact(kpis.monthRevenueRub)}
          </div>
          <div className="text-[11px] text-[#5d6270] font-mono tabular-nums">
            Всего: {formatRubCompact(kpis.totalRevenueRub)}
          </div>
        </div>

        <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5d6270]">
            <span>Ожидают оплаты</span>
            <AlertCircle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
            {kpis.pendingOrders}
          </div>
          <div className="text-[11px] text-[#5d6270] font-mono tabular-nums">
            Открытых тикетов: {kpis.openTickets}
          </div>
        </div>
      </div>

      {/* Telegram Integration Widget & Tariff Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* SVG Donut Distribution */}
        <div className="lg:col-span-6 p-5 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[#111111]">Распределение организаций по тарифам</h2>
            <p className="text-xs text-[#5d6270]">Активные триалы и платные подписки</p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 140 140" className="w-36 h-36 -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth="16"
                />
                {totalDist > 0 &&
                  tariffDistribution.map(seg => {
                    const segLen = (seg.count / totalDist) * circumference;
                    const dashArray = `${segLen} ${circumference}`;
                    const dashOffset = -cumulativeOffset;
                    cumulativeOffset += segLen;
                    if (seg.count === 0) return null;
                    return (
                      <circle
                        key={seg.id}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="16"
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <div className="text-xl font-bold font-mono tabular-nums text-[#111111]">{totalDist}</div>
                <div className="text-[10px] text-[#5d6270] uppercase tracking-wider">Активных</div>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {tariffDistribution.map(seg => {
                const pct = totalDist > 0 ? Math.round((seg.count / totalDist) * 100) : 0;
                return (
                  <div key={seg.id} className="flex items-center justify-between text-xs border-b border-[#e5e7eb] pb-2 last:border-none last:pb-0">
                    <div className="flex items-center gap-2 font-semibold text-[#111111]">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span>{seg.name}</span>
                    </div>
                    <div className="font-mono tabular-nums text-[#5d6270]">
                      <strong className="text-[#111111]">{seg.count}</strong> ({pct}%)
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Telegram Integration Card */}
        <div className="lg:col-span-6 p-5 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#2f63ff]" />
                <h2 className="text-sm font-bold text-[#111111]">Уведомления владельцу в Telegram</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111111]">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    telegramStatus.configured ? 'bg-emerald-600' : 'bg-[#5d6270]'
                  }`}
                />
                <span>{telegramStatus.configured ? 'Подключено (.env)' : 'Не настроено'}</span>
              </span>
            </div>
            <p className="text-xs text-[#5d6270] leading-relaxed">
              Использует серверные переменные <code className="font-mono text-[#111111]">TELEGRAM_BOT_TOKEN</code> и{' '}
              <code className="font-mono text-[#111111]">MANAGER_TELEGRAM_ID</code> для мгновенной отправки сводки и новых тикетов поддержки.
            </p>
          </div>

          {tgNotice && (
            <div
              className={`p-3 rounded border text-xs ${
                tgNotice.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {tgNotice.text}
            </div>
          )}

          {canUseTelegram && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={tgBusy !== null}
                onClick={() => handleTelegramAction('test')}
                className="px-3.5 py-2 bg-white border border-[#d9dbe0] hover:border-[#111111] text-xs font-semibold text-[#111111] rounded cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {tgBusy === 'test' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-[#2f63ff]" />}
                <span>Тест связи</span>
              </button>
              <button
                type="button"
                disabled={tgBusy !== null}
                onClick={() => handleTelegramAction('report')}
                className="px-3.5 py-2 bg-[#111111] hover:bg-[#2f63ff] text-white text-xs font-semibold rounded cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {tgBusy === 'report' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Отчёт за сегодня</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expiring Soon & Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#d9dbe0] rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#f7f9ff] border-b border-[#d9dbe0] flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
              Истекают в ближайшие 7 дней
            </h2>
            <button
              type="button"
              onClick={() => onNavigateSection('users')}
              className="text-xs font-semibold text-[#2f63ff] hover:underline cursor-pointer"
            >
              Все клиенты →
            </button>
          </div>
          {expiringSoon.length === 0 ? (
            <div className="p-6 text-xs text-[#5d6270] text-center">
              Подписок с истечением в ближайшие 7 дней нет.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#f7f9ff]/60 border-b border-[#e5e7eb] text-[#5d6270]">
                  <tr>
                    <th className="py-2 px-3">Организация</th>
                    <th className="py-2 px-3">Тариф</th>
                    <th className="py-2 px-3">Статус</th>
                    <th className="py-2 px-3">До</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {expiringSoon.map(item => (
                    <tr key={item.subscriptionId}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#111111]">{item.organizationName}</div>
                        <div className="text-[11px] text-[#5d6270]">{item.ownerEmail || item.ownerName}</div>
                      </td>
                      <td className="py-2.5 px-3">{TARIFF_LABELS[item.tariffId] || item.tariffId}</td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.status === 'trial' ? 'bg-[#2f63ff]' : 'bg-amber-500'
                            }`}
                          />
                          <span>{item.status === 'trial' ? 'Триал' : 'Активна'}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">{formatDateRu(item.endsAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#d9dbe0] rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-[#f7f9ff] border-b border-[#d9dbe0] flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
              Последние платежи и счета
            </h2>
            <button
              type="button"
              onClick={() => onNavigateSection('orders')}
              className="text-xs font-semibold text-[#2f63ff] hover:underline cursor-pointer"
            >
              Все заказы →
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <div className="p-6 text-xs text-[#5d6270] text-center">
              Платежей и выставленных счетов пока нет.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#f7f9ff]/60 border-b border-[#e5e7eb] text-[#5d6270]">
                  <tr>
                    <th className="py-2 px-3">Организация</th>
                    <th className="py-2 px-3">Способ</th>
                    <th className="py-2 px-3">Сумма</th>
                    <th className="py-2 px-3">Статус</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb]">
                  {recentOrders.map(ord => (
                    <tr key={ord.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#111111]">{ord.organizationName}</div>
                        <div className="text-[11px] text-[#5d6270] font-mono tabular-nums">
                          {formatDateTimeRu(ord.createdAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {ord.invoiceNumber ? `Счёт ${ord.invoiceNumber}` : PAYMENT_METHOD_LABELS[ord.paymentMethod] || ord.paymentMethod}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-[#111111]">
                        {formatRubCompact(ord.amountRub)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              ord.status === 'succeeded'
                                ? 'bg-emerald-600'
                                : ord.status === 'pending'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                          />
                          <span>
                            {ord.status === 'succeeded'
                              ? 'Оплачен'
                              : ord.status === 'pending'
                              ? 'Ожидает'
                              : 'Отменён'}
                          </span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
