import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import { PlatformRole } from '../../types';
import { BillingPeriodMonths, TariffPlanConfig } from '../../config/tariffs';
import { notifyPricingUpdated } from '../../hooks/useLivePricing';
import { TARIFF_LABELS, formatDateTimeRu } from './adminUtils';
import { AlertCircle, CheckCircle2, Download, Loader2, RotateCcw, Save, Upload } from 'lucide-react';

interface AdminPricingTabProps {
  platformRole: PlatformRole;
  refreshNonce: number;
}

interface PricingHistoryRow {
  id: string;
  adminName: string;
  tariffId: string | null;
  changeType: string;
  oldValue: any;
  newValue: any;
  note: string;
  createdAt: string;
}

export const AdminPricingTab: React.FC<AdminPricingTabProps> = ({ platformRole, refreshNonce }) => {
  const { apiFetch } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [plans, setPlans] = useState<TariffPlanConfig[]>([]);
  const [discounts, setDiscounts] = useState<Record<BillingPeriodMonths, number>>({
    1: 0,
    3: 5,
    6: 10,
    12: 15,
  });
  const [savedSnapshot, setSavedSnapshot] = useState<string>('');
  const [history, setHistory] = useState<PricingHistoryRow[]>([]);
  const [note, setNote] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canEdit = ['super_admin', 'admin', 'pricing_manager'].includes(platformRole);

  const loadPricing = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/pricing');
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка загрузки тарифов');
        return;
      }
      setPlans(json.plans || []);
      const disc = {
        1: Number(json.discounts?.[1] ?? 0),
        3: Number(json.discounts?.[3] ?? 5),
        6: Number(json.discounts?.[6] ?? 10),
        12: Number(json.discounts?.[12] ?? 15),
      };
      setDiscounts(disc);
      setSavedSnapshot(JSON.stringify({ plans: json.plans || [], discounts: disc }));
      setHistory(json.history || []);
    } catch {
      setError('Ошибка соединения с сервером');
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadPricing();
  }, [loadPricing, refreshNonce]);

  const currentSnapshot = JSON.stringify({ plans, discounts });
  const isDirty = Boolean(savedSnapshot && currentSnapshot !== savedSnapshot);

  const updatePlanField = (id: string, field: keyof TariffPlanConfig, val: string | number) => {
    setPlans(prev =>
      prev.map(p => (p.id === id ? { ...p, [field]: val } : p))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch('/api/admin/pricing', {
        method: 'PUT',
        body: JSON.stringify({
          plans,
          discounts,
          note: note.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Не удалось сохранить тарифы');
        return;
      }
      setNote('');
      setNotice('Тарифная сетка и скидки обновлены на сайте и в биллинге');
      notifyPricingUpdated();
      await loadPricing();
    } catch {
      setError('Ошибка сохранения тарифов');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelChanges = () => {
    if (!savedSnapshot) return;
    try {
      const parsed = JSON.parse(savedSnapshot);
      setPlans(parsed.plans);
      setDiscounts(parsed.discounts);
    } catch {}
  };

  const handleExportXlsx = async () => {
    try {
      const res = await apiFetch('/api/admin/pricing/export.xlsx');
      if (!res.ok) {
        setError('Не удалось выгрузить прайс-лист');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SKLADIN_Pricing_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError('Ошибка скачивания XLSX');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const ab = await file.arrayBuffer();
      const wb = XLSX.read(ab, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet);

      let parsedDiscounts: Record<number, number> | undefined;
      if (wb.SheetNames[1]) {
        const discSheet = wb.Sheets[wb.SheetNames[1]];
        const discRows = XLSX.utils.sheet_to_json<Record<string, any>>(discSheet);
        if (discRows.length > 0) {
          parsedDiscounts = { ...discounts };
          for (const dr of discRows) {
            const m = Number(dr.months);
            if ([1, 3, 6, 12].includes(m)) {
              parsedDiscounts[m] = Number(dr.discountPercent ?? parsedDiscounts[m]);
            }
          }
        }
      }

      const res = await apiFetch('/api/admin/pricing/import', {
        method: 'POST',
        body: JSON.stringify({
          plans: rows,
          discounts: parsedDiscounts,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'Ошибка импорта файла прайс-листа');
        return;
      }
      setNotice('Прайс-лист успешно импортирован из .xlsx и применён на платформе');
      notifyPricingUpdated();
      await loadPricing();
    } catch {
      setError('Не удалось прочитать Excel-файл (.xlsx)');
    } finally {
      setSaving(false);
    }
  };

  if (loading && plans.length === 0) {
    return (
      <div className="p-8 bg-[#f7f9ff] border border-[#d9dbe0] rounded-md flex items-center justify-center gap-2 text-xs text-[#5d6270]">
        <Loader2 className="w-4 h-4 animate-spin text-[#2f63ff]" />
        <span>Загрузка тарифной сетки...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#111111]">Тарифы, лимиты и скидки</h1>
          <p className="text-xs text-[#5d6270]">
            Все изменения сразу применяются на публичном лендинге, странице регистрации и в окне оплаты /app
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportXlsx}
            className="px-3 py-2 bg-white border border-[#d9dbe0] hover:border-[#2f63ff] text-xs font-semibold text-[#111111] rounded cursor-pointer inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#2f63ff]" />
            <span>Экспорт .xlsx</span>
          </button>
          {canEdit && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-2 bg-white border border-[#d9dbe0] hover:border-[#2f63ff] text-xs font-semibold text-[#111111] rounded cursor-pointer inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-[#2f63ff]" />
                <span>Импорт .xlsx</span>
              </button>
            </>
          )}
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

      {/* 3 Tariff Plan Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {plans.map(plan => (
          <div
            key={plan.id}
            className={`p-5 bg-[#f7f9ff] border rounded-md space-y-3.5 text-xs ${
              plan.recommended ? 'border-[#2f63ff]' : 'border-[#d9dbe0]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-[#5d6270] uppercase">{plan.id}</span>
              {plan.recommended && (
                <span className="text-[11px] font-semibold text-[#2f63ff]">Рекомендуемый</span>
              )}
            </div>

            <div>
              <label className="block font-semibold text-[#111111] mb-1">Название тарифа</label>
              <input
                type="text"
                disabled={!canEdit}
                value={plan.name}
                onChange={e => updatePlanField(plan.id, 'name', e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#d9dbe0] rounded font-bold text-[#111111] disabled:bg-[#f3f4f6]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold text-[#111111] mb-1">Цена/мес (₽)</label>
                <input
                  type="number"
                  min={100}
                  step={100}
                  disabled={!canEdit}
                  value={plan.monthlyPriceRub}
                  onChange={e => updatePlanField(plan.id, 'monthlyPriceRub', Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-white border border-[#d9dbe0] rounded font-mono tabular-nums font-bold disabled:bg-[#f3f4f6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#111111] mb-1">Макс. ПВЗ</label>
                <input
                  type="number"
                  min={1}
                  disabled={!canEdit}
                  value={plan.maxLocations}
                  onChange={e => updatePlanField(plan.id, 'maxLocations', Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-white border border-[#d9dbe0] rounded font-mono tabular-nums disabled:bg-[#f3f4f6]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#111111] mb-1">Макс. сотр.</label>
                <input
                  type="number"
                  min={1}
                  disabled={!canEdit}
                  value={plan.maxStaff}
                  onChange={e => updatePlanField(plan.id, 'maxStaff', Number(e.target.value))}
                  className="w-full px-2.5 py-2 bg-white border border-[#d9dbe0] rounded font-mono tabular-nums disabled:bg-[#f3f4f6]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#111111] mb-1">Подзаголовок на карточке</label>
              <textarea
                rows={2}
                disabled={!canEdit}
                value={plan.subtitle}
                onChange={e => updatePlanField(plan.id, 'subtitle', e.target.value)}
                className="w-full px-3 py-1.5 bg-white border border-[#d9dbe0] rounded resize-none disabled:bg-[#f3f4f6]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#111111] mb-1">Примечание масштаба</label>
              <input
                type="text"
                disabled={!canEdit}
                value={plan.scaleNote}
                onChange={e => updatePlanField(plan.id, 'scaleNote', e.target.value)}
                className="w-full px-3 py-1.5 bg-white border border-[#d9dbe0] rounded disabled:bg-[#f3f4f6]"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Period Discounts & Save Bar */}
      <div className="p-5 bg-white border border-[#d9dbe0] rounded-md space-y-4 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#111111]">Скидки за длительность периода (%)</h2>
            <p className="text-[#5d6270]">Автоматически применяются при выборе 3, 6 или 12 месяцев</p>
          </div>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDiscounts({ 1: 0, 3: 5, 6: 10, 12: 15 })}
                className="px-2.5 py-1 bg-[#f7f9ff] border border-[#d9dbe0] hover:border-[#2f63ff] rounded font-medium cursor-pointer"
              >
                Стандарт 0 / 5 / 10 / 15%
              </button>
              <button
                type="button"
                onClick={() => setDiscounts({ 1: 0, 3: 10, 6: 15, 12: 20 })}
                className="px-2.5 py-1 bg-[#f7f9ff] border border-[#d9dbe0] hover:border-[#2f63ff] rounded font-medium cursor-pointer"
              >
                Акция 0 / 10 / 15 / 20%
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {([1, 3, 6, 12] as BillingPeriodMonths[]).map(m => (
            <div key={m} className="p-3 bg-[#f7f9ff] border border-[#d9dbe0] rounded">
              <label className="block font-semibold text-[#111111] mb-1">
                Период {m} мес. (%)
              </label>
              <input
                type="number"
                min={0}
                max={90}
                disabled={!canEdit}
                value={discounts[m] ?? 0}
                onChange={e =>
                  setDiscounts(prev => ({ ...prev, [m]: Math.max(0, Math.min(90, Number(e.target.value))) }))
                }
                className="w-full px-3 py-1.5 bg-white border border-[#d9dbe0] rounded font-mono tabular-nums font-bold disabled:bg-[#f3f4f6]"
              />
            </div>
          ))}
        </div>

        {canEdit && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#e5e7eb]">
            <input
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Комментарий к изменению прайс-листа для журнала (необязательно)..."
              className="flex-1 px-3 py-2 border border-[#d9dbe0] rounded text-xs"
            />
            <div className="flex items-center gap-2 shrink-0">
              {isDirty && (
                <button
                  type="button"
                  onClick={handleCancelChanges}
                  className="px-3.5 py-2 border border-[#d9dbe0] hover:border-[#111111] rounded font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Отменить</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving || !isDirty}
                onClick={handleSave}
                className="px-4 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] disabled:bg-[#e5e7eb] disabled:text-[#5d6270] text-white font-semibold rounded inline-flex items-center gap-1.5 cursor-pointer"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>{isDirty ? 'Сохранить изменения*' : 'Сохранено'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pricing Change History */}
      <div className="bg-white border border-[#d9dbe0] rounded-md overflow-hidden">
        <div className="px-4 py-3 bg-[#f7f9ff] border-b border-[#d9dbe0] text-xs font-bold text-[#111111]">
          История изменений цен и лимитов
        </div>
        {history.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#5d6270]">Изменения ещё не фиксировались</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#f7f9ff]/60 border-b border-[#e5e7eb] text-[#5d6270]">
                <tr>
                  <th className="py-2 px-3">Дата</th>
                  <th className="py-2 px-3">Администратор</th>
                  <th className="py-2 px-3">Тип</th>
                  <th className="py-2 px-3">Примечание</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb]">
                {history.map(h => (
                  <tr key={h.id}>
                    <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                      {formatDateTimeRu(h.createdAt)}
                    </td>
                    <td className="py-2 px-3 font-semibold text-[#111111]">{h.adminName}</td>
                    <td className="py-2 px-3 font-mono text-[#2f63ff]">
                      {h.changeType} {h.tariffId ? `(${TARIFF_LABELS[h.tariffId] || h.tariffId})` : ''}
                    </td>
                    <td className="py-2 px-3 text-[#5d6270]">{h.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
