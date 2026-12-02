import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PlatformRole } from '../../types';
import { AdminModal, formatDateRu, formatRubCompact } from './adminUtils';
import { AlertCircle, Calculator, Loader2, Plus, Trash2 } from 'lucide-react';

interface AdminPromosTabProps {
  platformRole: PlatformRole;
  refreshNonce: number;
}

interface PromoRow {
  id: string;
  code: string;
  discountPercent: number;
  expiresAt: string | null;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  createdByName: string | null;
  createdAt: string;
}

export const AdminPromosTab: React.FC<AdminPromosTabProps> = ({ platformRole, refreshNonce }) => {
  const { apiFetch } = useApp();
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create promo form
  const [codeInput, setCodeInput] = useState('');
  const [discountInput, setDiscountInput] = useState(15);
  const [expiresInput, setExpiresInput] = useState('');
  const [maxUsesInput, setMaxUsesInput] = useState('');
  const [creating, setCreating] = useState(false);

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<PromoRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Inline test calculator
  const [testCode, setTestCode] = useState('');
  const [testTariff, setTestTariff] = useState('business');
  const [testPeriod, setTestPeriod] = useState(3);
  const [testResult, setTestResult] = useState<any>(null);
  const [testing, setTesting] = useState(false);

  const canDelete = ['super_admin', 'admin', 'pricing_manager'].includes(platformRole);

  const loadPromos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/promos');
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка загрузки промокодов');
        return;
      }
      setPromos(json.promos || []);
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadPromos();
  }, [loadPromos, refreshNonce]);

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch('/api/admin/promos', {
        method: 'POST',
        body: JSON.stringify({
          code: codeInput.trim().toUpperCase(),
          discountPercent: Number(discountInput),
          expiresAt: expiresInput ? expiresInput : null,
          maxUses: maxUsesInput.trim() ? Number(maxUsesInput) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Не удалось создать промокод');
        return;
      }
      setCodeInput('');
      setExpiresInput('');
      setMaxUsesInput('');
      setNotice(`Промокод ${json.code} создан`);
      loadPromos();
    } catch {
      setError('Ошибка создания промокода');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (promo: PromoRow) => {
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/promos/${encodeURIComponent(promo.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !promo.isActive }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Не удалось обновить статус промокода');
        return;
      }
      loadPromos();
    } catch {
      setError('Ошибка обновления промокода');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/admin/promos/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка удаления промокода');
        return;
      }
      setDeleteTarget(null);
      setNotice(`Промокод ${deleteTarget.code} удалён`);
      loadPromos();
    } catch {
      setError('Ошибка удаления промокода');
    } finally {
      setDeleting(false);
    }
  };

  const handleTestPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setTesting(true);
    try {
      const res = await apiFetch('/api/admin/promos/test', {
        method: 'POST',
        body: JSON.stringify({
          code: testCode.trim(),
          tariffId: testTariff,
          periodMonths: testPeriod,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        setTestResult(json);
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#111111]">Промокоды и проверка скидок</h1>
        <p className="text-xs text-[#5d6270]">
          Промокоды суммируются поверх скидки выбранного периода оплаты и сразу работают в биллинге /app
        </p>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-900">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Create Form */}
        <form
          onSubmit={handleCreatePromo}
          className="lg:col-span-7 p-5 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md space-y-4 text-xs"
        >
          <div className="font-bold text-sm text-[#111111]">Новый промокод</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Код (латиница/цифры) *</label>
              <input
                type="text"
                required
                value={codeInput}
                onChange={e => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                placeholder="SKLAD20"
                className="w-full px-3 py-2 bg-white border border-[#d9dbe0] rounded font-mono uppercase focus:outline-none focus:border-[#2f63ff]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Скидка (1–99%) *</label>
              <input
                type="number"
                required
                min={1}
                max={99}
                value={discountInput}
                onChange={e => setDiscountInput(Number(e.target.value))}
                className="w-full px-3 py-2 bg-white border border-[#d9dbe0] rounded font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Действует до (пусто = бессрочно)</label>
              <input
                type="date"
                value={expiresInput}
                onChange={e => setExpiresInput(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#d9dbe0] rounded font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#111111] mb-1">Макс. активаций (пусто = безлимит)</label>
              <input
                type="number"
                min={1}
                value={maxUsesInput}
                onChange={e => setMaxUsesInput(e.target.value)}
                placeholder="Без ограничений"
                className="w-full px-3 py-2 bg-white border border-[#d9dbe0] rounded font-mono tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white font-semibold rounded inline-flex items-center gap-1.5 cursor-pointer"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Создать промокод</span>
          </button>
        </form>

        {/* Inline Calculator */}
        <form
          onSubmit={handleTestPromo}
          className="lg:col-span-5 p-5 bg-white border border-[#d9dbe0] rounded-md space-y-3 text-xs"
        >
          <div className="flex items-center gap-2 font-bold text-sm text-[#111111]">
            <Calculator className="w-4 h-4 text-[#2f63ff]" />
            <span>Калькулятор расчёта цены</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={testCode}
              onChange={e => setTestCode(e.target.value.toUpperCase())}
              placeholder="Промокод"
              className="px-2.5 py-2 border border-[#d9dbe0] rounded font-mono uppercase"
            />
            <select
              value={testTariff}
              onChange={e => setTestTariff(e.target.value)}
              className="px-2.5 py-2 border border-[#d9dbe0] rounded bg-white"
            >
              <option value="start">Старт</option>
              <option value="business">Бизнес</option>
              <option value="maximum">Максимум</option>
            </select>
            <select
              value={testPeriod}
              onChange={e => setTestPeriod(Number(e.target.value))}
              className="px-2.5 py-2 border border-[#d9dbe0] rounded bg-white"
            >
              <option value={1}>1 мес.</option>
              <option value={3}>3 мес.</option>
              <option value={6}>6 мес.</option>
              <option value={12}>12 мес.</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={testing}
            className="w-full py-2 bg-[#111111] hover:bg-[#2f63ff] text-white font-semibold rounded cursor-pointer"
          >
            {testing ? 'Расчёт...' : 'Рассчитать итог'}
          </button>

          {testResult && (
            <div className="p-3 bg-[#f7f9ff] border border-[#d9dbe0] rounded space-y-1">
              {!testResult.promo.valid && testCode.trim() && (
                <div className="text-rose-700 font-semibold">{testResult.promo.reason}</div>
              )}
              {testResult.promo.valid && (
                <div className="text-emerald-700 font-semibold">
                  Промокод {testResult.promo.code}: −{testResult.promo.discountPercent}%
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#5d6270]">После скидки периода (−{testResult.calculation.discountPercent}%):</span>
                <span className="font-mono tabular-nums font-semibold">
                  {formatRubCompact(testResult.calculation.finalPriceRub)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-[#111111] text-sm pt-1 border-t border-[#e5e7eb]">
                <span>Итого к оплате:</span>
                <span className="font-mono tabular-nums text-[#2f63ff]">
                  {formatRubCompact(testResult.calculation.finalAfterPromoRub)}
                </span>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Promos Table */}
      <div className="bg-white border border-[#d9dbe0] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#f7f9ff] border-b border-[#d9dbe0] text-[#5d6270]">
              <tr>
                <th className="py-2.5 px-3">Код</th>
                <th className="py-2.5 px-3">Скидка</th>
                <th className="py-2.5 px-3">Использования</th>
                <th className="py-2.5 px-3">Срок до</th>
                <th className="py-2.5 px-3">Статус</th>
                <th className="py-2.5 px-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e7eb]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5d6270]">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2 text-[#2f63ff]" />
                    Загрузка промокодов...
                  </td>
                </tr>
              ) : promos.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#5d6270]">Промокодов пока нет</td>
                </tr>
              ) : (
                promos.map(p => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#111111]">{p.code}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-emerald-700">
                      −{p.discountPercent}%
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {p.usedCount} / {p.maxUses != null ? p.maxUses : '∞'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {p.expiresAt ? formatDateRu(p.expiresAt) : 'Бессрочно'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            p.isActive ? 'bg-emerald-600' : 'bg-[#5d6270]'
                          }`}
                        />
                        <span>{p.isActive ? 'Активен' : 'Отключён'}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(p)}
                          className="px-2.5 py-1 bg-white border border-[#d9dbe0] hover:border-[#2f63ff] rounded font-medium cursor-pointer"
                        >
                          {p.isActive ? 'Выключить' : 'Включить'}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 bg-white border border-rose-300 hover:bg-rose-50 text-rose-700 rounded cursor-pointer"
                            title="Удалить промокод"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirm Modal */}
      <AdminModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Удаление промокода"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-[#111111]">
              Удалить промокод <strong className="font-mono">{deleteTarget.code}</strong>? Действие попадёт в журнал аудита.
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
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded font-semibold cursor-pointer"
              >
                {deleting ? 'Удаление...' : 'Удалить'}
              </button>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
