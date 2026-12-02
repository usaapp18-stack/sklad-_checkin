import React, { useCallback, useEffect, useId, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SupportTicketItem } from '../../types';
import {
  AlertCircle,
  CheckCircle2,
  LifeBuoy,
  Loader2,
  MessageSquarePlus,
  Send,
  X,
} from 'lucide-react';

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnreadChange?: (count: number) => void;
}

const STATUS_META: Record<string, { label: string; dotClass: string }> = {
  new: { label: 'Новое', dotClass: 'bg-[#2f63ff]' },
  in_progress: { label: 'В работе', dotClass: 'bg-amber-500' },
  answered: { label: 'Есть ответ', dotClass: 'bg-emerald-600' },
  closed: { label: 'Закрыто', dotClass: 'bg-[#5d6270]' },
};

export const SupportModal: React.FC<SupportModalProps> = ({ isOpen, onClose, onUnreadChange }) => {
  const topicInputId = useId();
  const messageInputId = useId();
  const replyInputId = useId();
  const { apiFetch, organization } = useApp();

  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTicket, setActiveTicket] = useState<SupportTicketItem | null>(null);
  const [mode, setMode] = useState<'list' | 'new'>('list');

  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [newTopic, setNewTopic] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const loadTickets = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const res = await apiFetch('/api/v1/support/tickets');
      const data = await res.json();
      if (res.ok && data?.success) {
        const list: SupportTicketItem[] = Array.isArray(data.tickets) ? data.tickets : [];
        setTickets(list);
        onUnreadChange?.(Number(data.unreadCount || 0));
        if (list.length > 0) {
          setSelectedId(prev => prev || list[0].id);
        } else {
          setMode('new');
        }
      } else {
        setError(data?.error?.message || 'Не удалось загрузить обращения');
      }
    } catch {
      setError('Ошибка соединения с сервером поддержки');
    } finally {
      setLoadingList(false);
    }
  }, [apiFetch, onUnreadChange]);

  const loadTicketDetail = useCallback(
    async (ticketId: string) => {
      setLoadingDetail(true);
      try {
        const res = await apiFetch(`/api/v1/support/tickets/${encodeURIComponent(ticketId)}`);
        const data = await res.json();
        if (res.ok && data?.success && data.ticket) {
          setActiveTicket(data.ticket);
          setTickets(prev => {
            const next = prev.map(t =>
              t.id === ticketId ? { ...t, unreadForClient: false } : t
            );
            onUnreadChange?.(next.filter(t => t.unreadForClient).length);
            return next;
          });
        }
      } catch {
        // ignore
      } finally {
        setLoadingDetail(false);
      }
    },
    [apiFetch, onUnreadChange]
  );

  useEffect(() => {
    if (!isOpen) return;
    setBanner(null);
    setError(null);
    loadTickets();
  }, [isOpen, loadTickets]);

  useEffect(() => {
    if (!isOpen || mode !== 'list' || !selectedId) return;
    loadTicketDetail(selectedId);
  }, [isOpen, mode, selectedId, loadTicketDetail]);

  if (!isOpen) return null;

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBanner(null);

    if (newTopic.trim().length < 2) {
      setError('Укажите тему обращения');
      return;
    }
    if (newMessage.trim().length < 5) {
      setError('Опишите вопрос подробнее (минимум 5 символов)');
      return;
    }

    setSending(true);
    try {
      const res = await apiFetch('/api/v1/support/tickets', {
        method: 'POST',
        body: JSON.stringify({
          topic: newTopic.trim(),
          message: newMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data.ticket) {
        setError(data?.error?.message || 'Не удалось отправить обращение');
        return;
      }

      const created: SupportTicketItem = data.ticket;
      setNewTopic('');
      setNewMessage('');
      setTickets(prev => [created, ...prev]);
      setSelectedId(created.id);
      setActiveTicket(created);
      setMode('list');
      setBanner('Обращение отправлено в поддержку SKLADIN');
    } catch {
      setError('Ошибка сети при отправке обращения');
    } finally {
      setSending(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/v1/support/tickets/${encodeURIComponent(activeTicket.id)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: replyText.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data.ticket) {
        setError(data?.error?.message || 'Не удалось отправить сообщение');
        return;
      }
      setReplyText('');
      setActiveTicket(data.ticket);
      setTickets(prev =>
        prev.map(t => (t.id === data.ticket.id ? { ...t, ...data.ticket, lastMessagePreview: replyText.trim() } : t))
      );
    } catch {
      setError('Ошибка отправки сообщения');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111]/55 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl bg-white border border-[#d9dbe0] rounded-md overflow-hidden my-auto max-h-[90dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#111111] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <LifeBuoy className="w-5 h-5 text-[#2f63ff] shrink-0" />
            <div className="min-w-0">
              <h2 id="support-modal-title" className="text-base font-bold truncate">
                Поддержка SKLADIN
              </h2>
              <p className="text-xs text-white/70 truncate">
                {organization?.name || 'Личный кабинет'} · диалоги с командой поддержки
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMode('new');
                setError(null);
                setBanner(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                mode === 'new'
                  ? 'bg-[#2f63ff] text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Новое обращение</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-white/70 hover:text-white rounded cursor-pointer transition-colors"
              aria-label="Закрыть окно поддержки"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-[420px] grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left Ticket List */}
          <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-[#d9dbe0] bg-[#f7f9ff] overflow-y-auto max-h-[260px] md:max-h-none">
            <div className="px-4 py-3 border-b border-[#d9dbe0] flex items-center justify-between text-xs">
              <span className="font-semibold text-[#111111]">Мои обращения</span>
              <span className="font-mono tabular-nums text-[#5d6270]">{tickets.length}</span>
            </div>

            {loadingList ? (
              <div className="p-6 flex items-center justify-center text-xs text-[#5d6270] gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#2f63ff]" />
                <span>Загрузка обращений...</span>
              </div>
            ) : tickets.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#5d6270] space-y-2">
                <p>У вас пока нет обращений в поддержку.</p>
                <button
                  type="button"
                  onClick={() => setMode('new')}
                  className="px-3 py-1.5 bg-[#2f63ff] text-white font-semibold rounded cursor-pointer"
                >
                  Создать обращение
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#e5e7eb]">
                {tickets.map(t => {
                  const active = mode === 'list' && selectedId === t.id;
                  const meta = STATUS_META[t.status] || STATUS_META.new;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(t.id);
                        setMode('list');
                        setError(null);
                        setBanner(null);
                      }}
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer space-y-1 ${
                        active ? 'bg-white border-l-2 border-l-[#2f63ff]' : 'hover:bg-white/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#111111] truncate">{t.topic}</span>
                        {t.unreadForClient && (
                          <span className="w-2 h-2 rounded-full bg-[#2f63ff] shrink-0" title="Новый ответ" />
                        )}
                      </div>
                      {t.lastMessagePreview && (
                        <p className="text-[11px] text-[#5d6270] truncate">{t.lastMessagePreview}</p>
                      )}
                      <div className="flex items-center justify-between text-[11px] text-[#5d6270]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#111111]">
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          <span>{meta.label}</span>
                        </span>
                        <span className="font-mono tabular-nums">
                          {new Date(t.lastMessageAt).toLocaleDateString('ru-RU')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Workspace */}
          <div className="md:col-span-7 flex flex-col overflow-hidden bg-white">
            {error && (
              <div className="mx-4 mt-4 p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {banner && (
              <div className="mx-4 mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{banner}</span>
              </div>
            )}

            {mode === 'new' ? (
              <form onSubmit={handleCreateTicket} className="p-5 space-y-4 overflow-y-auto flex-1">
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">Новое обращение в поддержку</h3>
                  <p className="text-xs text-[#5d6270] mt-0.5">
                    Опишите вопрос по настройке, тарифам, оплате или работе кабинета — мы ответим здесь и уведомим вас в кабинете.
                  </p>
                </div>

                <div>
                  <label htmlFor={topicInputId} className="block text-xs font-semibold text-[#111111] mb-1">
                    Тема обращения
                  </label>
                  <input
                    id={topicInputId}
                    type="text"
                    required
                    value={newTopic}
                    onChange={e => setNewTopic(e.target.value)}
                    placeholder="Например: Продление тарифа Бизнес по счёту"
                    className="w-full px-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs text-[#111111] focus:outline-none focus:border-[#2f63ff]"
                  />
                </div>

                <div>
                  <label htmlFor={messageInputId} className="block text-xs font-semibold text-[#111111] mb-1">
                    Подробности
                  </label>
                  <textarea
                    id={messageInputId}
                    required
                    rows={5}
                    value={newMessage}
                    onChange={e => setNewMessage(e.target.value)}
                    placeholder="Опишите задачу или вопрос..."
                    className="w-full px-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs text-[#111111] focus:outline-none focus:border-[#2f63ff] resize-y"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  {tickets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMode('list')}
                      className="px-4 py-2 bg-white border border-[#d9dbe0] hover:border-[#111111] text-xs font-semibold text-[#111111] rounded cursor-pointer"
                    >
                      Отмена
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={sending}
                    className="px-4 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] disabled:bg-[#e5e7eb] text-white text-xs font-semibold rounded cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Отправить в поддержку</span>
                  </button>
                </div>
              </form>
            ) : loadingDetail ? (
              <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#5d6270] gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#2f63ff]" />
                <span>Загрузка переписки...</span>
              </div>
            ) : activeTicket ? (
              <>
                <div className="px-5 py-3.5 border-b border-[#e5e7eb] flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#111111] truncate">{activeTicket.topic}</h3>
                    <div className="text-[11px] text-[#5d6270] font-mono tabular-nums">
                      Создано: {new Date(activeTicket.createdAt).toLocaleString('ru-RU')}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] shrink-0">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        (STATUS_META[activeTicket.status] || STATUS_META.new).dotClass
                      }`}
                    />
                    <span>{(STATUS_META[activeTicket.status] || STATUS_META.new).label}</span>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f7f9ff]/50">
                  {(activeTicket.messages || []).map(msg => {
                    const isClient = msg.authorType === 'client';
                    return (
                      <div
                        key={msg.id}
                        className={`p-3 rounded border text-xs space-y-1 max-w-[88%] ${
                          isClient
                            ? 'ml-auto bg-white border-[#d9dbe0]'
                            : 'mr-auto bg-[#eef2ff] border-[#c7d6ff]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-[11px]">
                          <span className="font-bold text-[#111111]">
                            {isClient ? msg.authorName || 'Вы' : `${msg.authorName} · Поддержка SKLADIN`}
                          </span>
                          <span className="font-mono tabular-nums text-[#5d6270]">
                            {new Date(msg.createdAt).toLocaleString('ru-RU', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-[#111111] whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleSendReply} className="p-3.5 border-t border-[#d9dbe0] bg-white flex items-end gap-2 shrink-0">
                  <label htmlFor={replyInputId} className="sr-only">
                    Сообщение в поддержку
                  </label>
                  <textarea
                    id={replyInputId}
                    rows={2}
                    value={replyText}
                    onChange={e => setReplyText(e.target.value)}
                    placeholder="Напишите сообщение или уточнение..."
                    className="flex-1 px-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs text-[#111111] focus:outline-none focus:border-[#2f63ff] resize-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="h-[52px] px-4 bg-[#111111] hover:bg-[#2f63ff] disabled:bg-[#e5e7eb] disabled:text-[#5d6270] text-white text-xs font-semibold rounded cursor-pointer transition-colors inline-flex items-center gap-1.5 shrink-0"
                  >
                    {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Отправить</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-6 text-xs text-[#5d6270]">
                Выберите обращение слева или создайте новое.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
