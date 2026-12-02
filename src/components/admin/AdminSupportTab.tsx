import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PlatformRole, SupportTicketItem } from '../../types';
import { formatDateTimeRu } from './adminUtils';
import { AlertCircle, Loader2, Search, Send } from 'lucide-react';

interface AdminSupportTabProps {
  platformRole: PlatformRole;
  refreshNonce: number;
  onTicketsChanged?: () => void;
}

const STATUS_TABS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'Все' },
  { key: 'new', label: 'Новые' },
  { key: 'in_progress', label: 'В работе' },
  { key: 'answered', label: 'Отвечено' },
  { key: 'closed', label: 'Закрыто' },
];

const STATUS_DOT: Record<string, { label: string; color: string }> = {
  new: { label: 'Новое', color: 'bg-[#2f63ff]' },
  in_progress: { label: 'В работе', color: 'bg-amber-500' },
  answered: { label: 'Отвечено', color: 'bg-emerald-600' },
  closed: { label: 'Закрыто', color: 'bg-[#5d6270]' },
};

export const AdminSupportTab: React.FC<AdminSupportTabProps> = ({
  refreshNonce,
  onTicketsChanged,
}) => {
  const { apiFetch } = useApp();
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTicket, setActiveTicket] = useState<SupportTicketItem | null>(null);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadTickets = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        search: debouncedSearch,
      });
      const res = await apiFetch(`/api/admin/support/tickets?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка загрузки обращений');
        return;
      }
      const list: SupportTicketItem[] = json.tickets || [];
      setTickets(list);
      if (list.length > 0) {
        setSelectedId(prev => (prev && list.some(t => t.id === prev) ? prev : list[0].id));
      } else {
        setSelectedId(null);
        setActiveTicket(null);
      }
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setLoadingList(false);
    }
  }, [apiFetch, statusFilter, debouncedSearch]);

  const loadDetail = useCallback(
    async (ticketId: string) => {
      setLoadingDetail(true);
      try {
        const res = await apiFetch(`/api/admin/support/tickets/${encodeURIComponent(ticketId)}`);
        const json = await res.json();
        if (res.ok && json?.success && json.ticket) {
          setActiveTicket(json.ticket);
          setTickets(prev =>
            prev.map(t => (t.id === ticketId ? { ...t, unreadForAdmin: false } : t))
          );
          onTicketsChanged?.();
        }
      } catch {
        // ignore
      } finally {
        setLoadingDetail(false);
      }
    },
    [apiFetch, onTicketsChanged]
  );

  useEffect(() => {
    loadTickets();
  }, [loadTickets, refreshNonce]);

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    }
  }, [selectedId, loadDetail]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/support/tickets/${encodeURIComponent(activeTicket.id)}/reply`, {
        method: 'POST',
        body: JSON.stringify({ body: replyText.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json.ticket) {
        setError(json?.error?.message || 'Не удалось отправить ответ');
        return;
      }
      setReplyText('');
      setActiveTicket(json.ticket);
      setTickets(prev =>
        prev.map(t =>
          t.id === json.ticket.id
            ? { ...t, status: json.ticket.status, unreadForAdmin: false, lastMessageAt: json.ticket.lastMessageAt }
            : t
        )
      );
      onTicketsChanged?.();
    } catch {
      setError('Ошибка отправки ответа');
    } finally {
      setSending(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!activeTicket) return;
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/support/tickets/${encodeURIComponent(activeTicket.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success || !json.ticket) {
        setError(json?.error?.message || 'Не удалось обновить статус');
        return;
      }
      setActiveTicket(json.ticket);
      setTickets(prev =>
        prev.map(t =>
          t.id === json.ticket.id
            ? { ...t, status: json.ticket.status, unreadForAdmin: json.ticket.unreadForAdmin }
            : t
        )
      );
      onTicketsChanged?.();
    } catch {
      setError('Ошибка изменения статуса');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#111111]">Входящие обращения и поддержка</h1>
          <p className="text-xs text-[#5d6270]">
            Обращения руководителей из личного кабинета (/app) и заявки с формы /contacts
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-[#f7f9ff] p-1 border border-[#d9dbe0] rounded">
          {STATUS_TABS.map(tab => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  active ? 'bg-[#111111] text-white' : 'text-[#5d6270] hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#5d6270] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Поиск по клиенту, контакту, теме..."
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-[#d9dbe0] rounded text-xs focus:outline-none focus:border-[#2f63ff]"
          />
        </div>
      </div>

      {/* 2-Column Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#d9dbe0] rounded-md overflow-hidden bg-white min-h-[540px]">
        {/* Left List */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#d9dbe0] bg-[#f7f9ff] overflow-y-auto max-h-[340px] lg:max-h-[600px]">
          {loadingList ? (
            <div className="p-8 flex items-center justify-center text-xs text-[#5d6270] gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#2f63ff]" />
              <span>Загрузка тикетов...</span>
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5d6270]">Обращений не найдено</div>
          ) : (
            <div className="divide-y divide-[#e5e7eb]">
              {tickets.map(t => {
                const active = selectedId === t.id;
                const st = STATUS_DOT[t.status] || STATUS_DOT.new;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer space-y-1 ${
                      active ? 'bg-white border-l-2 border-l-[#2f63ff]' : 'hover:bg-white/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#111111] truncate">{t.topic}</span>
                      <span className="text-[10px] font-mono text-[#5d6270] shrink-0">
                        {t.source === 'contacts' ? 'Контакты' : 'ЛК'}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-[#111111] truncate">
                      {t.requesterName} · <span className="font-mono text-[#5d6270]">{t.requesterContact}</span>
                    </div>
                    {t.lastMessagePreview && (
                      <p className="text-[11px] text-[#5d6270] truncate">{t.lastMessagePreview}</p>
                    )}
                    <div className="flex items-center justify-between text-[11px] pt-0.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
                        <span className={`w-1.5 h-1.5 rounded-full ${st.color}`} />
                        <span>{st.label}</span>
                        {t.unreadForAdmin && <span className="text-[#2f63ff] font-bold">· Новое</span>}
                      </span>
                      <span className="font-mono tabular-nums text-[#5d6270]">
                        {formatDateTimeRu(t.lastMessageAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Thread */}
        <div className="lg:col-span-7 flex flex-col justify-between bg-white max-h-[600px]">
          {loadingDetail ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#5d6270] gap-2 p-8">
              <Loader2 className="w-4 h-4 animate-spin text-[#2f63ff]" />
              <span>Загрузка переписки...</span>
            </div>
          ) : activeTicket ? (
            <>
              <div className="p-4 border-b border-[#e5e7eb] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#111111] truncate">{activeTicket.topic}</h2>
                  <div className="text-[11px] text-[#5d6270]">
                    {activeTicket.requesterName} ({activeTicket.requesterContact})
                    {activeTicket.organizationName ? ` · ${activeTicket.organizationName}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={activeTicket.status}
                    onChange={e => handleStatusChange(e.target.value)}
                    className="px-2.5 py-1.5 border border-[#d9dbe0] rounded text-xs font-medium bg-white"
                  >
                    <option value="new">Новое</option>
                    <option value="in_progress">В работе</option>
                    <option value="answered">Отвечено</option>
                    <option value="closed">Закрыто</option>
                  </select>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f7f9ff]/40">
                {(activeTicket.messages || []).map(msg => {
                  const isAdmin = msg.authorType === 'admin';
                  return (
                    <div
                      key={msg.id}
                      className={`p-3 rounded border text-xs space-y-1 max-w-[88%] ${
                        isAdmin
                          ? 'ml-auto bg-[#eef2ff] border-[#c7d6ff]'
                          : 'mr-auto bg-white border-[#d9dbe0]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[11px]">
                        <span className="font-bold text-[#111111]">
                          {isAdmin ? `${msg.authorName} (Команда SKLADIN)` : msg.authorName}
                        </span>
                        <span className="font-mono tabular-nums text-[#5d6270]">
                          {formatDateTimeRu(msg.createdAt)}
                        </span>
                      </div>
                      <p className="text-[#111111] whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleReply} className="p-3.5 border-t border-[#d9dbe0] flex items-end gap-2 shrink-0">
                <textarea
                  rows={2}
                  value={replyText}
                  onChange={e => setReplyText(e.target.value)}
                  placeholder="Напишите ответ клиенту (для пользователей ЛК он появится в окне Поддержки и в уведомлениях)..."
                  className="flex-1 px-3 py-2 border border-[#d9dbe0] rounded text-xs focus:outline-none focus:border-[#2f63ff] resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="h-[52px] px-4 bg-[#2f63ff] hover:bg-[#1f4fe0] disabled:bg-[#e5e7eb] disabled:text-[#5d6270] text-white text-xs font-semibold rounded cursor-pointer inline-flex items-center gap-1.5 shrink-0"
                >
                  {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Ответить</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#5d6270]">
              Выберите тикет из списка слева
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
