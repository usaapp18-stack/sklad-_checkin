import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PlatformRole } from '../../types';
import {
  AdminModal,
  GRANT_DURATION_OPTIONS,
  PLATFORM_ROLE_LABELS,
  TARIFF_LABELS,
  formatDateRu,
  formatDateTimeRu,
  formatRubCompact,
} from './adminUtils';
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  UserCog,
} from 'lucide-react';

interface AdminUsersTabProps {
  platformRole: PlatformRole;
  refreshNonce: number;
}

interface AdminUserRow {
  id: string;
  login: string;
  email: string | null;
  phone: string | null;
  name: string;
  role: string;
  platformRole: PlatformRole | null;
  status: string;
  organizationId: string | null;
  organizationName: string | null;
  organizationInn: string | null;
  subscription: {
    id: string;
    tariffId: string;
    status: string;
    periodMonths: number;
    endsAt: string | null;
  } | null;
  createdAt: string;
}

interface UserDetailPayload {
  user: AdminUserRow;
  organization: any;
  subscription: any;
  usage: { locationsCount: number; staffCount: number } | null;
  subscriptionHistory: any[];
  payments: any[];
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({ platformRole, refreshNonce }) => {
  const { apiFetch } = useApp();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [detailModalUser, setDetailModalUser] = useState<UserDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Edit user modal
  const [editTarget, setEditTarget] = useState<AdminUserRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editStatus, setEditStatus] = useState('active');
  const [editPlatformRole, setEditPlatformRole] = useState<string>('');
  const [editSaving, setEditSaving] = useState(false);

  // Create user fields
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgInn, setNewOrgInn] = useState('');
  const [newTariffId, setNewTariffId] = useState('business');
  const [newDurationKey, setNewDurationKey] = useState('trial');
  const [newCreating, setNewCreating] = useState(false);

  // One-time temp password result
  const [tempPasswordInfo, setTempPasswordInfo] = useState<{
    userName: string;
    email: string | null;
    password: string;
  } | null>(null);
  const [copiedPwd, setCopiedPwd] = useState(false);

  // Subscription grant inside detail modal
  const [grantTariff, setGrantTariff] = useState('business');
  const [grantDuration, setGrantDuration] = useState('1m');
  const [grantBusy, setGrantBusy] = useState(false);

  const canWrite = ['super_admin', 'admin', 'manager'].includes(platformRole);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '50',
        status: statusFilter,
        search: debouncedSearch,
      });
      const res = await apiFetch(`/api/admin/users?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка загрузки клиентов');
        return;
      }
      setUsers(json.users || []);
      setTotalPages(json.pagination?.totalPages || 1);
      setTotalCount(json.pagination?.total || 0);
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, page, statusFilter, debouncedSearch]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers, refreshNonce]);

  const openDetailModal = async (userId: string) => {
    setDetailLoading(true);
    setDetailModalUser(null);
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(userId)}`);
      const json = await res.json();
      if (res.ok && json?.success) {
        setDetailModalUser(json);
        setGrantTariff(json.subscription?.tariffId || 'business');
      } else {
        setError(json?.error?.message || 'Не удалось загрузить карточку');
      }
    } catch {
      setError('Ошибка загрузки карточки клиента');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewCreating(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim(),
          phone: newPhone.trim(),
          organizationName: newOrgName.trim(),
          inn: newOrgInn.trim() || undefined,
          tariffId: newTariffId,
          durationKey: newDurationKey,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка создания клиента');
        return;
      }
      setCreateOpen(false);
      setNotice(`Клиент «${newName.trim()}» создан`);
      setTempPasswordInfo({
        userName: newName.trim(),
        email: newEmail.trim() || newPhone.trim(),
        password: json.temporaryPassword,
      });
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewOrgName('');
      setNewOrgInn('');
      loadUsers();
    } catch {
      setError('Ошибка сети при создании клиента');
    } finally {
      setNewCreating(false);
    }
  };

  const openEditModal = (u: AdminUserRow) => {
    setEditTarget(u);
    setEditName(u.name);
    setEditEmail(u.email || '');
    setEditPhone(u.phone || '');
    setEditStatus(u.status || 'active');
    setEditPlatformRole(u.platformRole || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditSaving(true);
    setError(null);
    try {
      const body: Record<string, any> = {
        name: editName.trim(),
        email: editEmail.trim() || null,
        phone: editPhone.trim() || null,
        status: editStatus,
      };
      if (platformRole === 'super_admin') {
        body.platformRole = editPlatformRole || null;
      }
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(editTarget.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Не удалось обновить профиль');
        return;
      }
      setEditTarget(null);
      setNotice('Профиль пользователя обновлён');
      loadUsers();
      if (detailModalUser?.user.id === editTarget.id) {
        openDetailModal(editTarget.id);
      }
    } catch {
      setError('Ошибка обновления пользователя');
    } finally {
      setEditSaving(false);
    }
  };

  const handleResetPassword = async (u: AdminUserRow) => {
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(u.id)}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка сброса пароля');
        return;
      }
      setCopiedPwd(false);
      setTempPasswordInfo({
        userName: json.userName || u.name,
        email: json.email || u.email,
        password: json.temporaryPassword,
      });
    } catch {
      setError('Ошибка сети при сбросе пароля');
    }
  };

  const handleGrantInModal = async () => {
    if (!detailModalUser) return;
    setGrantBusy(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/subscriptions/grant', {
        method: 'POST',
        body: JSON.stringify({
          userId: detailModalUser.user.id,
          organizationId: detailModalUser.organization?.id,
          tariffId: grantTariff,
          durationKey: grantDuration,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Не удалось выдать подписку');
        return;
      }
      setNotice('Подписка успешно выдана');
      await Promise.all([openDetailModal(detailModalUser.user.id), loadUsers()]);
    } catch {
      setError('Ошибка выдачи подписки');
    } finally {
      setGrantBusy(false);
    }
  };

  const handleRevokeInModal = async () => {
    if (!detailModalUser?.organization?.id) return;
    setGrantBusy(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/subscriptions/revoke', {
        method: 'POST',
        body: JSON.stringify({ organizationId: detailModalUser.organization.id }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка отзыва подписки');
        return;
      }
      setNotice('Подписка переведена в режим чтения');
      await Promise.all([openDetailModal(detailModalUser.user.id), loadUsers()]);
    } catch {
      setError('Ошибка отзыва подписки');
    } finally {
      setGrantBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#111111]">Клиенты и подписки</h1>
          <p className="text-xs text-[#5d6270]">
            Руководители складов, их организации, статусы подписок и роли команды платформы
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="px-4 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white text-xs font-semibold rounded cursor-pointer inline-flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Создать клиента</span>
          </button>
        )}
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
          <button type="button" onClick={() => setNotice(null)} className="text-xs underline cursor-pointer">
            Скрыть
          </button>
        </div>
      )}

      {/* Search & Filter */}
      <div className="p-4 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5d6270] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            placeholder="Поиск по ФИО, Email, телефону, логину или названию организации..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs text-[#111111] focus:outline-none focus:border-[#2f63ff]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-white border border-[#d9dbe0] rounded text-xs font-medium text-[#111111] focus:outline-none focus:border-[#2f63ff]"
        >
          <option value="all">Все статусы</option>
          <option value="active">Активная подписка</option>
          <option value="trial">Пробный период</option>
          <option value="expired_readonly">Истекла (чтение)</option>
          <option value="none">Без организации</option>
          <option value="platform">Команда платформы</option>
        </select>
        <div className="text-xs font-mono tabular-nums text-[#5d6270] shrink-0">
          Найдено: <strong className="text-[#111111]">{totalCount}</strong>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#d9dbe0] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f7f9ff] border-b border-[#d9dbe0] text-[#5d6270]">
              <tr>
                <th className="py-2.5 px-3">Клиент / Контакт</th>
                <th className="py-2.5 px-3">Организация</th>
                <th className="py-2.5 px-3">Подписка</th>
                <th className="py-2.5 px-3">Срок до</th>
                <th className="py-2.5 px-3">Роль платформы</th>
                <th className="py-2.5 px-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5d6270]">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#2f63ff]" />
                    Загрузка клиентов...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5d6270]">
                    Клиенты по заданному фильтру не найдены
                  </td>
                </tr>
              ) : (
                users.map(u => {
                  const sub = u.subscription;
                  return (
                    <tr key={u.id} className="hover:bg-[#f7f9ff]/60">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#111111]">{u.name}</div>
                        <div className="text-[11px] font-mono text-[#5d6270]">
                          {u.email || u.login} {u.phone ? `· ${u.phone}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {u.organizationName ? (
                          <div>
                            <div className="font-medium text-[#111111]">{u.organizationName}</div>
                            {u.organizationInn && (
                              <div className="text-[11px] font-mono text-[#5d6270]">ИНН {u.organizationInn}</div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#5d6270]">Не создана</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {sub ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                sub.status === 'active'
                                  ? 'bg-emerald-600'
                                  : sub.status === 'trial'
                                  ? 'bg-[#2f63ff]'
                                  : 'bg-rose-500'
                              }`}
                            />
                            <span className="font-semibold text-[#111111]">
                              {TARIFF_LABELS[sub.tariffId] || sub.tariffId}
                            </span>
                            <span className="text-[#5d6270]">
                              ({sub.status === 'active' ? 'Активна' : sub.status === 'trial' ? 'Триал' : 'Чтение'})
                            </span>
                          </span>
                        ) : (
                          <span className="text-[#5d6270]">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#111111]">
                        {formatDateRu(sub?.endsAt)}
                      </td>
                      <td className="py-2.5 px-3">
                        {u.platformRole ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#2f63ff]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#2f63ff]" />
                            <span>{PLATFORM_ROLE_LABELS[u.platformRole] || u.platformRole}</span>
                          </span>
                        ) : (
                          <span className="text-[#5d6270]">Клиент SaaS</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetailModal(u.id)}
                            className="px-2.5 py-1 bg-white border border-[#d9dbe0] hover:border-[#2f63ff] text-xs font-medium text-[#111111] rounded cursor-pointer"
                          >
                            Подписка
                          </button>
                          {canWrite && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(u)}
                                className="p-1.5 bg-white border border-[#d9dbe0] hover:border-[#111111] text-[#111111] rounded cursor-pointer"
                                title="Редактировать профиль и роль"
                              >
                                <UserCog className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleResetPassword(u)}
                                className="p-1.5 bg-white border border-[#d9dbe0] hover:border-[#111111] text-[#111111] rounded cursor-pointer"
                                title="Сбросить пароль (выдать временный)"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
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

      {/* Create Client Modal */}
      <AdminModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Создание клиента и организации"
        subtitle="Автоматически создастся руководитель, организация и выбранный режим подписки"
      >
        <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#111111] mb-1">ФИО руководителя *</label>
            <input
              type="text"
              required
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="Смирнов Алексей Игоревич"
              className="w-full px-3 py-2 border border-[#d9dbe0] rounded focus:outline-none focus:border-[#2f63ff]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Email *</label>
              <input
                type="email"
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                placeholder="owner@company.ru"
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded font-mono focus:outline-none focus:border-[#2f63ff]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Телефон</label>
              <input
                type="tel"
                value={newPhone}
                onChange={e => setNewPhone(e.target.value)}
                placeholder="+7 999 000-00-00"
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded font-mono focus:outline-none focus:border-[#2f63ff]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Организация</label>
              <input
                type="text"
                value={newOrgName}
                onChange={e => setNewOrgName(e.target.value)}
                placeholder="ООО «Склад Сервис»"
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded focus:outline-none focus:border-[#2f63ff]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#111111] mb-1">ИНН</label>
              <input
                type="text"
                value={newOrgInn}
                onChange={e => setNewOrgInn(e.target.value)}
                placeholder="7700000000"
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded font-mono focus:outline-none focus:border-[#2f63ff]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Тариф</label>
              <select
                value={newTariffId}
                onChange={e => setNewTariffId(e.target.value)}
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded bg-white"
              >
                <option value="start">Старт</option>
                <option value="business">Бизнес</option>
                <option value="maximum">Максимум</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Начальная подписка</label>
              <select
                value={newDurationKey}
                onChange={e => setNewDurationKey(e.target.value)}
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded bg-white"
              >
                <option value="trial">Триал 7 дней</option>
                {GRANT_DURATION_OPTIONS.map(opt => (
                  <option key={opt.key} value={opt.key}>
                    Выдать: {opt.label}
                  </option>
                ))}
                <option value="none">Без доступа (режим чтения)</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 border border-[#d9dbe0] rounded font-semibold cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={newCreating}
              className="px-4 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white rounded font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              {newCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Создать и сгенерировать пароль</span>
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Edit Profile & Platform Role Modal */}
      <AdminModal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Редактирование пользователя"
        subtitle={editTarget ? editTarget.email || editTarget.login : undefined}
      >
        <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-[#111111] mb-1">ФИО</label>
            <input
              type="text"
              required
              value={editName}
              onChange={e => setEditName(e.target.value)}
              className="w-full px-3 py-2 border border-[#d9dbe0] rounded"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Email</label>
              <input
                type="email"
                value={editEmail}
                onChange={e => setEditEmail(e.target.value)}
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Телефон</label>
              <input
                type="tel"
                value={editPhone}
                onChange={e => setEditPhone(e.target.value)}
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Статус аккаунта</label>
              <select
                value={editStatus}
                onChange={e => setEditStatus(e.target.value)}
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded bg-white"
              >
                <option value="active">Активен</option>
                <option value="blocked">Заблокирован</option>
                <option value="archived">В архиве</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#111111] mb-1">
                Роль платформы (RBAC)
              </label>
              <select
                value={editPlatformRole}
                onChange={e => setEditPlatformRole(e.target.value)}
                disabled={platformRole !== 'super_admin'}
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded bg-white disabled:bg-[#f3f4f6]"
              >
                <option value="">Нет (обычный клиент SaaS)</option>
                {(Object.keys(PLATFORM_ROLE_LABELS) as PlatformRole[]).map(roleKey => (
                  <option key={roleKey} value={roleKey}>
                    {PLATFORM_ROLE_LABELS[roleKey]} ({roleKey})
                  </option>
                ))}
              </select>
              {platformRole !== 'super_admin' && (
                <p className="text-[11px] text-[#5d6270] mt-1">
                  Назначать роли может только Владелец платформы (super_admin)
                </p>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-2 border border-[#d9dbe0] rounded font-semibold cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={editSaving}
              className="px-4 py-2 bg-[#111111] hover:bg-[#2f63ff] text-white rounded font-semibold cursor-pointer"
            >
              {editSaving ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </AdminModal>

      {/* One-time Temp Password Modal */}
      <AdminModal
        isOpen={Boolean(tempPasswordInfo)}
        onClose={() => setTempPasswordInfo(null)}
        title="Временный пароль сформирован"
        subtitle="Показывается один раз. Пароль хранится в БД только в виде bcrypt-хэша."
        maxWidthClass="max-w-md"
      >
        {tempPasswordInfo && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 bg-[#f7f9ff] border border-[#d9dbe0] rounded space-y-1">
              <div className="font-semibold text-[#111111]">{tempPasswordInfo.userName}</div>
              {tempPasswordInfo.email && (
                <div className="font-mono text-[#5d6270]">{tempPasswordInfo.email}</div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 px-3 py-2.5 bg-[#111111] text-white font-mono text-sm tracking-wide rounded select-all">
                {tempPasswordInfo.password}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(tempPasswordInfo.password).catch(() => {});
                  setCopiedPwd(true);
                }}
                className="px-3 py-2.5 border border-[#d9dbe0] hover:border-[#2f63ff] rounded font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedPwd ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                <span>{copiedPwd ? 'Скопировано' : 'Копировать'}</span>
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setTempPasswordInfo(null)}
                className="px-4 py-2 bg-[#111111] text-white rounded font-semibold cursor-pointer"
              >
                Закрыть
              </button>
            </div>
          </div>
        )}
      </AdminModal>

      {/* User & Subscription Detail Modal */}
      <AdminModal
        isOpen={detailLoading || Boolean(detailModalUser)}
        onClose={() => setDetailModalUser(null)}
        title={detailModalUser ? `Карточка: ${detailModalUser.user.name}` : 'Загрузка карточки...'}
        subtitle={detailModalUser?.organization?.name || 'Организация не создана'}
        maxWidthClass="max-w-3xl"
      >
        {detailLoading ? (
          <div className="py-8 flex items-center justify-center text-xs text-[#5d6270] gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#2f63ff]" />
            <span>Загрузка данных организации и подписки...</span>
          </div>
        ) : detailModalUser ? (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-[#f7f9ff] border border-[#d9dbe0] rounded">
              <div>
                <div className="text-[#5d6270]">Подписка</div>
                <div className="font-bold text-[#111111] mt-0.5">
                  {detailModalUser.subscription
                    ? `${detailModalUser.subscription.tariffName} (${detailModalUser.subscription.status})`
                    : 'Не оформлена'}
                </div>
                <div className="font-mono text-[11px] text-[#5d6270]">
                  До:{' '}
                  {formatDateRu(
                    detailModalUser.subscription?.status === 'trial'
                      ? detailModalUser.subscription?.trialEndsAt
                      : detailModalUser.subscription?.currentPeriodEnd
                  )}
                </div>
              </div>
              <div>
                <div className="text-[#5d6270]">Квота складов / ПВЗ</div>
                <div className="font-bold font-mono tabular-nums text-[#111111] mt-0.5">
                  {detailModalUser.usage?.locationsCount ?? 0} / {detailModalUser.subscription?.maxLocations ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[#5d6270]">Квота сотрудников</div>
                <div className="font-bold font-mono tabular-nums text-[#111111] mt-0.5">
                  {detailModalUser.usage?.staffCount ?? 0} / {detailModalUser.subscription?.maxStaff ?? 0}
                </div>
              </div>
            </div>

            {canWrite && (
              <div className="p-4 border border-[#d9dbe0] rounded space-y-3">
                <div className="font-bold text-[#111111]">Ручное управление подпиской</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={grantTariff}
                    onChange={e => setGrantTariff(e.target.value)}
                    className="px-3 py-2 border border-[#d9dbe0] rounded bg-white"
                  >
                    <option value="start">Тариф: Старт</option>
                    <option value="business">Тариф: Бизнес</option>
                    <option value="maximum">Тариф: Максимум</option>
                  </select>
                  <select
                    value={grantDuration}
                    onChange={e => setGrantDuration(e.target.value)}
                    className="px-3 py-2 border border-[#d9dbe0] rounded bg-white"
                  >
                    {GRANT_DURATION_OPTIONS.map(o => (
                      <option key={o.key} value={o.key}>
                        Срок: {o.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={grantBusy}
                      onClick={handleGrantInModal}
                      className="flex-1 px-3 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white font-semibold rounded cursor-pointer"
                    >
                      Выдать / Продлить
                    </button>
                    {detailModalUser.organization?.id && (
                      <button
                        type="button"
                        disabled={grantBusy}
                        onClick={handleRevokeInModal}
                        className="px-3 py-2 bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 font-semibold rounded cursor-pointer"
                        title="Перевести подписку в режим чтения"
                      >
                        Отозвать
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Subscription History & Payments */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-[#d9dbe0] rounded overflow-hidden">
                <div className="px-3 py-2 bg-[#f7f9ff] border-b border-[#d9dbe0] font-bold text-[#111111]">
                  История изменений подписки
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-[#e5e7eb]">
                  {detailModalUser.subscriptionHistory.length === 0 ? (
                    <div className="p-3 text-[#5d6270]">Записей пока нет</div>
                  ) : (
                    detailModalUser.subscriptionHistory.map((h: any) => (
                      <div key={h.id} className="p-2.5 space-y-0.5">
                        <div className="font-semibold text-[#111111]">
                          {h.previous_status || '—'} → {h.new_status} ({h.tariff_id})
                        </div>
                        <div className="text-[11px] font-mono text-[#5d6270]">
                          {formatDateTimeRu(h.created_at)} · {h.reason || '—'}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="border border-[#d9dbe0] rounded overflow-hidden">
                <div className="px-3 py-2 bg-[#f7f9ff] border-b border-[#d9dbe0] font-bold text-[#111111]">
                  Платежи и счета организации
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-[#e5e7eb]">
                  {detailModalUser.payments.length === 0 ? (
                    <div className="p-3 text-[#5d6270]">Платежей пока нет</div>
                  ) : (
                    detailModalUser.payments.map((p: any) => (
                      <div key={p.id} className="p-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-[#111111]">
                            {p.invoice_number ? `Счёт ${p.invoice_number}` : p.payment_method} · {p.tariff_id}
                          </div>
                          <div className="text-[11px] font-mono text-[#5d6270]">
                            {formatDateTimeRu(p.created_at)} {p.promo_code ? `· ${p.promo_code}` : ''}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="font-bold text-[#111111]">{formatRubCompact(p.amount_rub)}</div>
                          <div className="text-[11px] text-[#5d6270]">{p.status}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-[#5d6270] inline-flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            <span>Нет данных</span>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
