import React, { useEffect } from 'react';
import { PlatformRole } from '../../types';
import { X } from 'lucide-react';

export type AdminSectionId =
  | 'overview'
  | 'users'
  | 'orders'
  | 'support'
  | 'pricing'
  | 'promos'
  | 'audit'
  | 'backups';

export const PLATFORM_ROLE_LABELS: Record<PlatformRole, string> = {
  super_admin: 'Владелец платформы',
  admin: 'Администратор',
  manager: 'Менеджер клиентов',
  support: 'Поддержка',
  content_manager: 'Контент-менеджер',
  pricing_manager: 'Менеджер тарифов',
};

export const TARIFF_LABELS: Record<string, string> = {
  start: 'Старт',
  business: 'Бизнес',
  maximum: 'Максимум',
};

export const GRANT_DURATION_OPTIONS: Array<{ key: string; label: string }> = [
  { key: '24h', label: '24 часа' },
  { key: '7d', label: '7 дней' },
  { key: '1m', label: '1 месяц' },
  { key: '3m', label: '3 месяца' },
  { key: '6m', label: '6 месяцев' },
  { key: '12m', label: '12 месяцев' },
  { key: 'lifetime', label: 'Бессрочно' },
];

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  card: 'Банковская карта',
  sbp: 'СБП (QR)',
  invoice: 'Счёт для юрлиц',
  yandex_split: 'Яндекс Сплит',
};

export function formatDateTimeRu(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateRu(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  if (d.getFullYear() >= 2095) return 'Бессрочно';
  return d.toLocaleDateString('ru-RU');
}

export function formatBytesRu(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
}

export function formatRubCompact(val: number): string {
  const num = Number(val || 0);
  const isInt = Number.isInteger(num);
  return (
    num.toLocaleString('ru-RU', {
      minimumFractionDigits: isInt ? 0 : 2,
      maximumFractionDigits: 2,
    }) + ' ₽'
  );
}

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-xl',
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111111]/55 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`w-full ${maxWidthClass} bg-white border border-[#d9dbe0] rounded-md overflow-hidden my-auto max-h-[92dvh] flex flex-col`}>
        <div className="px-5 py-3.5 bg-[#111111] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold truncate">{title}</h3>
            {subtitle && <p className="text-xs text-white/70 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-white/70 hover:text-white rounded cursor-pointer transition-colors"
            aria-label="Закрыть окно"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
