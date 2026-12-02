import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PlatformRole } from '../../types';
import {
  AdminModal,
  PAYMENT_METHOD_LABELS,
  TARIFF_LABELS,
  formatDateTimeRu,
  formatRubCompact,
} from './adminUtils';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Loader2,
  Mail,
  Search,
  XCircle,
} from 'lucide-react';

interface AdminOrdersTabProps {
  platformRole: PlatformRole;
  refreshNonce: number;
}

interface OrderRow {
  id: string;
  organizationId: string;
  organizationName: string;
  userId: string | null;
  userName: string;
  userEmail: string;
  tariffId: string;
  periodMonths: number;
  discountPercent: number;
  amountRub: number;
  promoCode: string | null;
  promoDiscountRub: number;
  paymentMethod: string;
  provider: string;
  status: string;
  invoiceNumber: string | null;
  companyRequisites: Record<string, any> | null;
  createdAt: string;
  paidAt: string | null;
}

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({ platformRole, refreshNonce }) => {
  const { apiFetch } = useApp();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [stats, setStats] = useState({
    totalOrders: 0,
    succeededOrders: 0,
    pendingOrders: 0,
    conversionPercent: 0,
    totalRevenueRub: 0,
    pendingRevenueRub: 0,
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Confirm/Cancel & Email Modals
  const [confirmTarget, setConfirmTarget] = useState<{ order: OrderRow; action: 'confirm' | 'cancel' } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [emailModalOrder, setEmailModalOrder] = useState<OrderRow | null>(null);
  const [emailCopied, setEmailCopied] = useState(false);

  const canModify = ['super_admin', 'admin', 'manager'].includes(platformRole);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '50',
        status: statusFilter,
        method: methodFilter,
        search: debouncedSearch,
      });
      const res = await apiFetch(`/api/admin/orders?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка загрузки платежей и счетов');
        return;
      }
      setOrders(json.orders || []);
      if (json.stats) setStats(json.stats);
      setTotalPages(json.pagination?.totalPages || 1);
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, page, statusFilter, methodFilter, debouncedSearch]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders, refreshNonce]);

  const handleOrderAction = async () => {
    if (!confirmTarget) return;
    setActionBusy(true);
    setError(null);
    try {
      const { order, action } = confirmTarget;
      const res = await apiFetch(`/api/admin/orders/${encodeURIComponent(order.id)}/${action}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Не удалось выполнить действие с заказом');
        return;
      }
      setConfirmTarget(null);
      setNotice(
        action === 'confirm'
          ? `Оплата по заказу ${order.invoiceNumber || order.id} подтверждена, подписка активирована`
          : `Заказ ${order.invoiceNumber || order.id} отменён`
      );
      loadOrders();
    } catch {
      setError('Ошибка выполнения операции');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDownloadExport = async () => {
    try {
      const res = await apiFetch('/api/admin/orders/export.xlsx');
      if (!res.ok) {
        setError('Ошибка экспорта XLSX');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SKLADIN_Orders_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Не удалось скачать файл экспорта');
    }
  };

  const buildEmailDraft = (ord: OrderRow) => {
    const tariffLabel = TARIFF_LABELS[ord.tariffId] || ord.tariffId;
    const refLabel = ord.invoiceNumber ? `счёту ${ord.invoiceNumber}` : `заказу ${ord.id}`;
    const subject = `SKLADIN — данные по ${refLabel} (${tariffLabel})`;
    const body = [
      `Здравствуйте, ${ord.userName}!`,
      '',
      `Организация: ${ord.organizationName}`,
      `Подписка SKLADIN: тариф «${tariffLabel}» на ${ord.periodMonths} мес.`,
      `Сумма к оплате: ${formatRubCompact(ord.amountRub)}`,
      ord.invoiceNumber ? `Номер счёта: ${ord.invoiceNumber}` : `Номер заказа: ${ord.id}`,
      ord.status === 'succeeded'
        ? 'Статус: оплата получена, подписка активирована в вашем личном кабинете.'
        : 'Статус: ожидаем поступление оплаты. После зачисления средств подписка активируется автоматически или через поддержку.',
      '',
      'С уважением,',
      'Команда поддержки SKLADIN',
    ].join('\n');
    return { subject, body };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#111111]">Платежи и счета</h1>
          <p className="text-xs text-[#5d6270]">
            Реестр оплат ЮKassa, СБП и B2B-счетов для юрлиц с ручным подтверждением зачисления
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadExport}
          className="px-3.5 py-2 bg-white border border-[#d9dbe0] hover:border-[#2f63ff] text-xs font-semibold text-[#111111] rounded cursor-pointer inline-flex items-center gap-1.5 shrink-0"
        >
          <Download className="w-4 h-4 text-[#2f63ff]" />
          <span>Скачать .xlsx</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md">
          <div className="text-xs text-[#5d6270]">Всего заказов и счетов</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#111111] mt-1">
            {stats.totalOrders}
          </div>
        </div>
        <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md">
          <div className="text-xs text-[#5d6270]">Оплачено / Конверсия</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#111111] mt-1">
            {stats.succeededOrders} <span className="text-sm text-[#2f63ff]">({stats.conversionPercent}%)</span>
          </div>
        </div>
        <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md">
          <div className="text-xs text-[#5d6270]">Поступило средств</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatRubCompact(stats.totalRevenueRub)}
          </div>
        </div>
        <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md">
          <div className="text-xs text-[#5d6270]">Ожидает оплаты ({stats.pendingOrders})</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatRubCompact(stats.pendingRevenueRub)}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline cursor-pointer">
            Скрыть
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5d6270] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Поиск по номеру счёта, ID заказа, организации или Email..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs text-[#111111] focus:outline-none focus:border-[#2f63ff]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs"
        >
          <option value="all">Все статусы</option>
          <option value="pending">Ожидает оплаты</option>
          <option value="succeeded">Оплачен</option>
          <option value="canceled">Отменён</option>
        </select>
        <select
          value={methodFilter}
          onChange={e => {
            setMethodFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs"
        >
          <option value="all">Все способы</option>
          <option value="invoice">Счёт для юрлиц</option>
          <option value="card">Банковская карта</option>
          <option value="sbp">СБП</option>
          <option value="yandex_split">Яндекс Сплит</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-[#d9dbe0] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f7f9ff] border-b border-[#d9dbe0] text-[#5d6270]">
              <tr>
                <th className="py-2.5 px-3">Счёт / Дата</th>
                <th className="py-2.5 px-3">Организация / Клиент</th>
                <th className="py-2.5 px-3">Тариф / Срок</th>
                <th className="py-2.5 px-3">Способ</th>
                <th className="py-2.5 px-3">Сумма</th>
                <th className="py-2.5 px-3">Статус</th>
                <th className="py-2.5 px-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#5d6270]">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#2f63ff]" />
                    Загрузка заказов...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#5d6270]">
                    Заказы и счета по выбранному фильтру не найдены
                  </td>
                </tr>
              ) : (
                orders.map(ord => (
                  <tr key={ord.id} className="hover:bg-[#f7f9ff]/60">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-semibold text-[#111111]">
                        {ord.invoiceNumber || ord.id.slice(0, 14)}
                      </div>
                      <div className="text-[11px] font-mono text-[#5d6270]">
                        {formatDateTimeRu(ord.createdAt)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#111111]">{ord.organizationName}</div>
                      <div className="text-[11px] text-[#5d6270]">
                        {ord.userName} {ord.userEmail ? `· ${ord.userEmail}` : ''}
                      </div>
                      {ord.companyRequisites?.inn && (
                        <div className="text-[11px] font-mono text-[#5d6270]">
                          ИНН {ord.companyRequisites.inn}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#111111]">
                        {TARIFF_LABELS[ord.tariffId] || ord.tariffId} · {ord.periodMonths} мес.
                      </div>
                      {ord.promoCode && (
                        <div className="text-[11px] font-mono text-emerald-700">
                          Промокод {ord.promoCode} (−{formatRubCompact(ord.promoDiscountRub)})
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      {PAYMENT_METHOD_LABELS[ord.paymentMethod] || ord.paymentMethod}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#111111]">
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
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEmailCopied(false);
                            setEmailModalOrder(ord);
                          }}
                          className="p-1.5 bg-white border border-[#d9dbe0] hover:border-[#2f63ff] rounded text-[#111111] cursor-pointer"
                          title="Шаблон письма клиенту"
                        >
                          <Mail className="w-3.5 h-3.5" />
                        </button>
                        {canModify && ord.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmTarget({ order: ord, action: 'confirm' })}
                              className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded cursor-pointer inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Подтвердить</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmTarget({ order: ord, action: 'cancel' })}
                              className="p-1.5 bg-white border border-rose-300 hover:bg-rose-50 text-rose-700 rounded cursor-pointer"
                              title="Отменить заказ"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-4 py-3 bg-[#f7f9ff] border-t border-[#d9dbe0] flex items-center justify-between text-xs">
            <span className="font-mono tabular-nums text-[#5d6270]">
              Страница {page} из {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="px-3 py-1 bg-white border border-[#d9dbe0] rounded disabled:opacity-50 cursor-pointer"
              >
                Назад
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="px-3 py-1 bg-white border border-[#d9dbe0] rounded disabled:opacity-50 cursor-pointer"
              >
                Вперёд
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirm/Cancel Order Modal */}
      <AdminModal
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        title={confirmTarget?.action === 'confirm' ? 'Подтвердить оплату и активировать подписку' : 'Отменить заказ'}
        maxWidthClass="max-w-md"
      >
        {confirmTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-[#111111] leading-relaxed">
              {confirmTarget.action === 'confirm'
                ? `Вы подтверждаете получение оплаты ${formatRubCompact(confirmTarget.order.amountRub)} по ${
                    confirmTarget.order.invoiceNumber || confirmTarget.order.id
                  } для организации «${confirmTarget.order.organizationName}»? Подписка будет активирована немедленно.`
                : `Вы уверены, что хотите отменить заказ ${confirmTarget.order.invoiceNumber || confirmTarget.order.id}?`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 border border-[#d9dbe0] rounded font-semibold cursor-pointer"
              >
                Назад
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleOrderAction}
                className={`px-4 py-2 text-white rounded font-semibold cursor-pointer ${
                  confirmTarget.action === 'confirm'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : 'bg-rose-700 hover:bg-rose-800'
                }`}
              >
                {actionBusy
                  ? 'Выполнение...'
                  : confirmTarget.action === 'confirm'
                  ? 'Подтвердить оплату'
                  : 'Отменить заказ'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Email Draft Modal */}
      <AdminModal
        isOpen={Boolean(emailModalOrder)}
        onClose={() => setEmailModalOrder(null)}
        title="Письмо клиенту по счёту / заказу"
        subtitle={emailModalOrder?.userEmail || emailModalOrder?.organizationName}
      >
        {emailModalOrder && (() => {
          const draft = buildEmailDraft(emailModalOrder);
          const mailtoHref = `mailto:${encodeURIComponent(emailModalOrder.userEmail || '')}?subject=${encodeURIComponent(
            draft.subject
          )}&body=${encodeURIComponent(draft.body)}`;
          return (
            <div className="space-y-3 text-xs">
              <div>
                <div className="text-[#5d6270] mb-1">Тема письма</div>
                <div className="px-3 py-2 bg-[#f7f9ff] border border-[#d9dbe0] rounded font-semibold text-[#111111]">
                  {draft.subject}
                </div>
              </div>
              <div>
                <div className="text-[#5d6270] mb-1">Текст письма</div>
                <textarea
                  readOnly
                  rows={10}
                  value={draft.body}
                  className="w-full px-3 py-2 bg-[#f7f9ff] border border-[#d9dbe0] rounded font-mono text-xs text-[#111111]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`${draft.subject}\n\n${draft.body}`).catch(() => {});
                    setEmailCopied(true);
                  }}
                  className="px-3.5 py-2 border border-[#d9dbe0] hover:border-[#2f63ff] rounded font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {emailCopied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                  <span>{emailCopied ? 'Скопировано' : 'Скопировать текст'}</span>
                </button>
                {emailModalOrder.userEmail && (
                  <a
                    href={mailtoHref}
                    className="px-3.5 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white rounded font-semibold inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Открыть в почте</span>
                  </a>
                )}
              </div>
            </div>
          );
        })()}
      </AdminModal>
    </div>
  );
};
