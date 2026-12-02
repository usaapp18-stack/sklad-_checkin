import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PlatformRole } from '../../types';
import { AdminModal, formatBytesRu, formatDateTimeRu } from './adminUtils';
import { AlertCircle, CheckCircle2, DatabaseBackup, Loader2, RotateCcw, Trash2 } from 'lucide-react';

interface AdminBackupsTabProps {
  platformRole: PlatformRole;
  refreshNonce: number;
}

interface BackupEntry {
  filename: string;
  engine: 'sqlite' | 'postgres';
  sizeBytes: number;
  createdAt: string;
  comment: string;
  createdBy: string | null;
}

export const AdminBackupsTab: React.FC<AdminBackupsTabProps> = ({ platformRole, refreshNonce }) => {
  const { apiFetch } = useApp();
  const [engine, setEngine] = useState<'sqlite' | 'postgres'>('sqlite');
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [comment, setComment] = useState('');

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [restoreTarget, setRestoreTarget] = useState<BackupEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BackupEntry | null>(null);
  const [busy, setBusy] = useState(false);

  const isSuperAdmin = platformRole === 'super_admin';

  const loadBackups = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/backups');
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка загрузки резервных копий');
        return;
      }
      setEngine(json.engine || 'sqlite');
      setBackups(json.backups || []);
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadBackups();
  }, [loadBackups, refreshNonce]);

  const handleCreateBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch('/api/admin/backups', {
        method: 'POST',
        body: JSON.stringify({ comment: comment.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Не удалось создать резервную копию');
        return;
      }
      setComment('');
      setNotice(`Резервная копия ${json.backup.filename} создана`);
      loadBackups();
    } catch {
      setError('Ошибка создания резервной копии');
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async () => {
    if (!restoreTarget) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch(`/api/admin/backups/${encodeURIComponent(restoreTarget.filename)}/restore`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка отката базы данных');
        return;
      }
      setRestoreTarget(null);
      setNotice(json.message || 'База данных восстановлена');
      loadBackups();
    } catch {
      setError('Ошибка при откате базы данных');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/backups/${encodeURIComponent(deleteTarget.filename)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка удаления копии');
        return;
      }
      setDeleteTarget(null);
      setNotice(`Файл ${deleteTarget.filename} удалён`);
      loadBackups();
    } catch {
      setError('Ошибка удаления резервной копии');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-[#111111]">Резервные копии и восстановление БД</h1>
          <p className="text-xs text-[#5d6270]">
            Движок базы данных: <span className="font-mono font-bold text-[#111111] uppercase">{engine}</span>. Перед откатом автоматически создаётся страховочная копия.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Create Backup Bar */}
      <form
        onSubmit={handleCreateBackup}
        className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md flex flex-col sm:flex-row items-stretch sm:items-center gap-3 text-xs"
      >
        <input
          type="text"
          value={comment}
          onChange={e => setComment(e.target.value)}
          placeholder="Комментарий к точке восстановления (например: Перед обновлением тарифов)..."
          className="flex-1 px-3 py-2 bg-white border border-[#d9dbe0] rounded focus:outline-none focus:border-[#2f63ff]"
        />
        <button
          type="submit"
          disabled={creating}
          className="px-4 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white font-semibold rounded cursor-pointer inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <DatabaseBackup className="w-4 h-4" />}
          <span>Создать резервную копию</span>
        </button>
      </form>

      {/* Backups List */}
      <div className="bg-white border border-[#d9dbe0] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f7f9ff] border-b border-[#d9dbe0] text-[#5d6270]">
              <tr>
                <th className="py-2.5 px-3">Файл копии</th>
                <th className="py-2.5 px-3">Движок</th>
                <th className="py-2.5 px-3">Размер</th>
                <th className="py-2.5 px-3">Создана</th>
                <th className="py-2.5 px-3">Комментарий</th>
                <th className="py-2.5 px-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5d6270]">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#2f63ff]" />
                    Загрузка списка бэкапов...
                  </td>
                </tr>
              ) : backups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5d6270]">
                    Резервные копии ещё не создавались
                  </td>
                </tr>
              ) : (
                backups.map(b => (
                  <tr key={b.filename}>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#111111]">{b.filename}</td>
                    <td className="py-2.5 px-3 font-mono uppercase text-[#2f63ff]">{b.engine}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">{formatBytesRu(b.sizeBytes)}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                      {formatDateTimeRu(b.createdAt)}
                    </td>
                    <td className="py-2.5 px-3 text-[#5d6270]">{b.comment || '—'}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {isSuperAdmin ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setRestoreTarget(b)}
                            className="px-2.5 py-1 bg-white border border-[#d9dbe0] hover:border-[#2f63ff] text-[#111111] font-semibold rounded cursor-pointer inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-[#2f63ff]" />
                            <span>Восстановить</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(b)}
                            className="p-1.5 bg-white border border-rose-300 hover:bg-rose-50 text-rose-700 rounded cursor-pointer"
                            title="Удалить копию"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#5d6270]">Откат доступен super_admin</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Restore Modal */}
      <AdminModal
        isOpen={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        title="Подтверждение отката базы данных"
        maxWidthClass="max-w-md"
      >
        {restoreTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-[#111111] leading-relaxed">
              Вы собираетесь восстановить базу данных из копии{' '}
              <strong className="font-mono">{restoreTarget.filename}</strong> от {formatDateTimeRu(restoreTarget.createdAt)}.
              Перед началом восстановления текущее состояние будет автоматически сохранено в страховочный файл <code className="font-mono">pre_restore_*</code>.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoreTarget(null)}
                className="px-4 py-2 border border-[#d9dbe0] rounded font-semibold cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRestore}
                className="px-4 py-2 bg-[#111111] hover:bg-[#2f63ff] text-white rounded font-semibold cursor-pointer"
              >
                {busy ? 'Восстановление...' : 'Восстановить БД'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Delete Modal */}
      <AdminModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Удаление резервной копии"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-[#111111]">
              Удалить файл резервной копии <strong className="font-mono">{deleteTarget.filename}</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-[#d9dbe0] rounded font-semibold cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleDelete}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded font-semibold cursor-pointer"
              >
                {busy ? 'Удаление...' : 'Удалить'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
