import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatDateTimeRu } from './adminUtils';
import { AlertCircle, ChevronDown, ChevronRight, Download, Loader2, Search } from 'lucide-react';

interface AdminAuditTabProps {
  refreshNonce: number;
}

interface AuditLogRow {
  id: string;
  category: string;
  action: string;
  entity: string;
  entityId: string | null;
  organizationId: string | null;
  actorUserId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorPlatformRole: string | null;
  ip: string | null;
  oldValue: any;
  newValue: any;
  details: any;
  createdAt: string;
}

const CATEGORIES = ['all', 'Подписки', 'Пользователь', 'Тарифы', 'Промокоды', 'Оплата/Заказ', 'Поддержка', 'Система'];

export const AdminAuditTab: React.FC<AdminAuditTabProps> = ({ refreshNonce }) => {
  const { apiFetch } = useApp();
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [category, setCategory] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rawJsonMode, setRawJsonMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '50',
        category,
        search: debouncedSearch,
      });
      const res = await apiFetch(`/api/admin/audit?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка загрузки журнала аудита');
        return;
      }
      setLogs(json.logs || []);
      setTotalPages(json.pagination?.totalPages || 1);
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, page, category, debouncedSearch]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit, refreshNonce]);

  const handleDownloadCsv = async () => {
    try {
      const res = await apiFetch(`/api/admin/audit/export.csv?category=${encodeURIComponent(category)}`);
      if (!res.ok) {
        setError('Ошибка выгрузки CSV');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SKLADIN_Audit_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Не удалось скачать CSV');
    }
  };

  const renderDiffRows = (oldVal: any, newVal: any) => {
    if (!oldVal && !newVal) return <span className="text-[#5d6270]">Нет зафиксированных полей</span>;
    const oldObj = oldVal && typeof oldVal === 'object' ? oldVal : { value: oldVal };
    const newObj = newVal && typeof newVal === 'object' ? newVal : { value: newVal };
    const keys = Array.from(new Set([...Object.keys(oldObj), ...Object.keys(newObj)]));

    return (
      <div className="space-y-1.5">
        {keys.map(k => {
          const prevStr = oldObj[k] === undefined ? '—' : JSON.stringify(oldObj[k]);
          const nextStr = newObj[k] === undefined ? '—' : JSON.stringify(newObj[k]);
          const changed = prevStr !== nextStr;
          return (
            <div
              key={k}
              className={`grid grid-cols-1 sm:grid-cols-12 gap-2 p-2 rounded border text-[11px] font-mono ${
                changed ? 'bg-white border-[#c7d6ff]' : 'bg-[#f7f9ff] border-[#e5e7eb]'
              }`}
            >
              <div className="sm:col-span-3 font-bold text-[#111111] truncate">{k}</div>
              <div className="sm:col-span-4 text-rose-700 break-all">Было: {prevStr}</div>
              <div className="sm:col-span-5 text-emerald-800 break-all">Стало: {nextStr}</div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#111111]">Журнал аудита и безопасности</h1>
          <p className="text-xs text-[#5d6270]">
            Полная фиксация административных операций: старое и новое значение (Было → Стало), ID администратора и IP
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="px-3.5 py-2 bg-white border border-[#d9dbe0] hover:border-[#2f63ff] text-xs font-semibold text-[#111111] rounded cursor-pointer inline-flex items-center gap-1.5 shrink-0"
        >
          <Download className="w-4 h-4 text-[#2f63ff]" />
          <span>Выгрузить CSV</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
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
            placeholder="Поиск по действию, объекту, администратору или Email..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs"
          />
        </div>
        <select
          value={category}
          onChange={e => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs"
        >
          {CATEGORIES.map(c => (
            <option key={c} value={c}>
              {c === 'all' ? 'Все категории' : c}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#d9dbe0] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f7f9ff] border-b border-[#d9dbe0] text-[#5d6270]">
              <tr>
                <th className="py-2.5 px-3 w-8" />
                <th className="py-2.5 px-3">Время</th>
                <th className="py-2.5 px-3">Категория</th>
                <th className="py-2.5 px-3">Действие / Объект</th>
                <th className="py-2.5 px-3">Администратор</th>
                <th className="py-2.5 px-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5d6270]">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#2f63ff]" />
                    Загрузка журнала...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5d6270]">Записей аудита не найдено</td>
                </tr>
              ) : (
                logs.map(row => {
                  const isExp = expandedId === row.id;
                  return (
                    <React.Fragment key={row.id}>
                      <tr
                        onClick={() => setExpandedId(isExp ? null : row.id)}
                        className="hover:bg-[#f7f9ff]/70 cursor-pointer"
                      >
                        <td className="py-2.5 px-3 text-[#5d6270]">
                          {isExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                          {formatDateTimeRu(row.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#2f63ff]">{row.category}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-semibold text-[#111111]">{row.action}</div>
                          <div className="text-[11px] text-[#5d6270]">
                            {row.entity} {row.entityId ? `· ${row.entityId}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#111111]">{row.actorName}</div>
                          {row.actorEmail && (
                            <div className="text-[11px] font-mono text-[#5d6270]">{row.actorEmail}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#5d6270]">{row.ip || '—'}</td>
                      </tr>
                      {isExp && (
                        <tr className="bg-[#f7f9ff]">
                          <td colSpan={6} className="p-4 border-t border-[#e5e7eb] space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#111111]">
                                Детали изменения (Было → Стало)
                              </span>
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  setRawJsonMode(v => !v);
                                }}
                                className="px-2.5 py-1 bg-white border border-[#d9dbe0] rounded text-[11px] font-mono cursor-pointer"
                              >
                                {rawJsonMode ? 'Вид: Таблица Diff' : 'Вид: Raw JSON'}
                              </button>
                            </div>
                            {rawJsonMode ? (
                              <pre className="p-3 bg-[#111111] text-white rounded text-[11px] font-mono overflow-x-auto">
                                {JSON.stringify(
                                  {
                                    oldValue: row.oldValue,
                                    newValue: row.newValue,
                                    details: row.details,
                                  },
                                  null,
                                  2
                                )}
                              </pre>
                            ) : (
                              renderDiffRows(row.oldValue, row.newValue)
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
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
    </div>
  );
};
