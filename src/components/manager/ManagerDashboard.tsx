import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { TodayView } from './TodayView';
import { StaffManagementView } from './StaffManagementView';
import { ApplicationsView } from './ApplicationsView';
import { ReportsView } from './ReportsView';
import { ExcelExportView } from './ExcelExportView';
import { SchedulePlannerView } from './SchedulePlannerView';
import { ShiftSwapManagerView } from './ShiftSwapManagerView';
import { PickupPointsManagementView } from './PickupPointsManagementView';
import { ScheduledNotificationsView } from './ScheduledNotificationsView';
import { TelegramSettingsView } from './TelegramSettingsView';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  Building2,
  CalendarCheck,
  CalendarDays,
  FileSpreadsheet,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

type ActiveViewId =
  | 'today'
  | 'schedule'
  | 'swaps'
  | 'staff'
  | 'applications'
  | 'pvz'
  | 'reports'
  | 'excel'
  | 'telegram'
  | 'notifications';

type NavGroupId = 'operations' | 'team' | 'finance' | 'automation';

interface NavSectionItem {
  id: ActiveViewId;
  groupId: NavGroupId;
  groupLabel: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  alertCount?: number;
  countLabel?: number;
  statusText?: string;
  statusTone?: 'ok' | 'warn';
}

const SIDEBAR_STORAGE_KEY = 'skladin_manager_sidebar_collapsed';

export const ManagerDashboard: React.FC = () => {
  const {
    staffList,
    applications,
    swaps,
    pickupPoints,
    telegramSettings,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ActiveViewId>('today');
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const pendingAppsCount = applications.filter(a => a.status === 'pending').length;
  const pendingSwapsCount = swaps.filter(s => s.status === 'open' || s.status === 'claimed').length;
  const activeStaffCount = staffList.filter((s: any) => s.status === 'active').length;
  const totalAttentionAlerts = pendingAppsCount + pendingSwapsCount;

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors in restricted environments
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isMobileDrawerOpen]);

  const navGroups: { id: NavGroupId; title: string }[] = [
    { id: 'operations', title: 'Оперативный контроль' },
    { id: 'team', title: 'Команда и объекты' },
    { id: 'finance', title: 'Табель и финансы' },
    { id: 'automation', title: 'Автоматизация' },
  ];

  const navSections: NavSectionItem[] = [
    {
      id: 'today',
      groupId: 'operations',
      groupLabel: 'Оперативный контроль',
      label: 'Сегодня на складах',
      desc: 'Оперативная сводка явок и открытых смен за текущий день',
      icon: CalendarDays,
    },
    {
      id: 'schedule',
      groupId: 'operations',
      groupLabel: 'Оперативный контроль',
      label: 'График смен',
      desc: 'Календарь назначений и планирование по шаблонам',
      icon: CalendarCheck,
    },
    {
      id: 'swaps',
      groupId: 'operations',
      groupLabel: 'Оперативный контроль',
      label: 'Биржа смен',
      desc: 'Запросы сотрудников на обмен и подмену смен',
      icon: ArrowLeftRight,
      alertCount: pendingSwapsCount > 0 ? pendingSwapsCount : undefined,
    },
    {
      id: 'staff',
      groupId: 'team',
      groupLabel: 'Команда и объекты',
      label: 'Работники склада',
      desc: 'Штат, роли, почасовые и сменные ставки, выработка',
      icon: Users,
      countLabel: activeStaffCount,
    },
    {
      id: 'applications',
      groupId: 'team',
      groupLabel: 'Команда и объекты',
      label: 'Анкеты кандидатов',
      desc: 'Заявки соискателей на работу и быстрое оформление',
      icon: UserPlus,
      alertCount: pendingAppsCount > 0 ? pendingAppsCount : undefined,
    },
    {
      id: 'pvz',
      groupId: 'team',
      groupLabel: 'Команда и объекты',
      label: 'Склады и объекты',
      desc: 'Точки, рабочие зоны, геозоны и QR-коды проходной',
      icon: Building2,
      countLabel: pickupPoints.length,
    },
    {
      id: 'reports',
      groupId: 'finance',
      groupLabel: 'Табель и финансы',
      label: 'Табель и расчёт ФОТ',
      desc: 'Отработанные часы, ночные доплаты, доходы и расходы',
      icon: BarChart3,
    },
    {
      id: 'excel',
      groupId: 'finance',
      groupLabel: 'Табель и финансы',
      label: 'Экспорт в Excel',
      desc: 'Готовые ведомости смен и выплат в формате .xlsx',
      icon: FileSpreadsheet,
    },
    {
      id: 'telegram',
      groupId: 'automation',
      groupLabel: 'Автоматизация',
      label: 'Telegram-бот',
      desc: 'Подключение уведомлений и ежедневных сводок в Telegram',
      icon: Send,
      statusText: telegramSettings?.isConfigured ? 'Активен' : 'Настроить',
      statusTone: telegramSettings?.isConfigured ? 'ok' : 'warn',
    },
    {
      id: 'notifications',
      groupId: 'automation',
      groupLabel: 'Автоматизация',
      label: 'Рассылки',
      desc: 'Автоматические напоминания сотрудникам по расписанию',
      icon: Bell,
    },
  ];

  const currentSection = navSections.find(s => s.id === activeTab) || navSections[0];
  const CurrentIcon = currentSection.icon;

  const renderSidebarNavItems = (collapsed: boolean, onSelect?: () => void) => (
    <nav className="space-y-4" aria-label="Разделы кабинета руководителя">
      {navGroups.map((group, groupIdx) => {
        const items = navSections.filter(s => s.groupId === group.id);
        return (
          <div
            key={group.id}
            className={groupIdx > 0 ? 'pt-3 border-t border-[#e5e7eb]' : ''}
          >
            {!collapsed && (
              <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5d6270]">
                {group.title}
              </div>
            )}
            <div className="space-y-0.5">
              {items.map(item => {
                const Icon = item.icon;
                const isSelected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      onSelect?.();
                    }}
                    title={collapsed ? item.label : item.desc}
                    aria-label={item.label}
                    aria-current={isSelected ? 'page' : undefined}
                    className={`relative w-full flex items-center rounded transition-colors cursor-pointer ${
                      collapsed
                        ? 'justify-center h-10 px-0'
                        : 'justify-between gap-2 px-2.5 py-2 text-left'
                    } ${
                      isSelected
                        ? 'bg-[#eef2ff] text-[#111111] font-semibold ring-1 ring-inset ring-[#dce4f8]'
                        : 'text-[#2d313b] hover:bg-[#f7f9ff] hover:text-[#111111] font-medium'
                    }`}
                  >
                    <span className={`flex items-center min-w-0 ${collapsed ? '' : 'gap-2.5'}`}>
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-[#2f63ff]' : 'text-[#5d6270]'
                        }`}
                      />
                      {!collapsed && (
                        <span className="text-xs truncate">{item.label}</span>
                      )}
                    </span>

                    {collapsed ? (
                      item.alertCount !== undefined && (
                        <span
                          className="absolute top-1.5 right-1.5 w-2 h-2 rounded-xs bg-[#2f63ff]"
                          aria-label={`Уведомлений: ${item.alertCount}`}
                        />
                      )
                    ) : (
                      <span className="shrink-0 flex items-center">
                        {item.alertCount !== undefined ? (
                          <span className="px-1.5 py-0.5 rounded-xs bg-[#2f63ff] text-white text-[10px] font-bold font-mono tabular-nums leading-none">
                            {item.alertCount}
                          </span>
                        ) : item.countLabel !== undefined ? (
                          <span
                            className={`text-[11px] font-mono tabular-nums font-semibold ${
                              isSelected ? 'text-[#2f63ff]' : 'text-[#5d6270]'
                            }`}
                          >
                            {item.countLabel}
                          </span>
                        ) : item.statusText ? (
                          <span
                            className={`text-[11px] font-medium ${
                              item.statusTone === 'ok' ? 'text-emerald-700' : 'text-[#b45309]'
                            }`}
                          >
                            {item.statusText}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="max-w-7xl mx-auto py-4 sm:py-6 px-4 sm:px-6 lg:px-8 text-[#111111]">
      <div className="flex items-start gap-5 lg:gap-6">
        {/* DESKTOP LEFT SIDEBAR (Collapsible: 244px <-> 64px) */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 sticky top-[76px] max-h-[calc(100vh-92px)] bg-white border border-[#d9dbe0] rounded-md transition-[width] duration-200 ${
            isSidebarCollapsed ? 'w-[64px]' : 'w-[244px]'
          }`}
          aria-label="Боковое меню руководителя"
        >
          {/* Sidebar Header & Collapse Toggle */}
          <div
            className={`flex items-center border-b border-[#e5e7eb] h-11 px-3 ${
              isSidebarCollapsed ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            {!isSidebarCollapsed && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5d6270] truncate">
                Управление
              </span>
            )}
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              className="p-1.5 rounded text-[#5d6270] hover:text-[#111111] hover:bg-[#f7f9ff] transition-colors cursor-pointer"
              title={isSidebarCollapsed ? 'Развернуть боковое меню' : 'Свернуть боковое меню'}
              aria-label={isSidebarCollapsed ? 'Развернуть боковое меню' : 'Свернуть боковое меню'}
              aria-expanded={!isSidebarCollapsed}
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Scrollable Sidebar Links */}
          <div className="flex-1 overflow-y-auto p-2.5">
            {renderSidebarNavItems(isSidebarCollapsed)}
          </div>
        </aside>

        {/* MAIN RIGHT WORKSPACE */}
        <div className="flex-1 min-w-0 space-y-5">
          {/* Active Section Context Bar + Mobile/Tablet Left Drawer Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#d9dbe0]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(true)}
                className="lg:hidden inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-white hover:bg-[#f7f9ff] text-[#111111] border border-[#d9dbe0] rounded text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                aria-label="Открыть меню разделов"
              >
                <PanelLeft className="w-4 h-4 text-[#2f63ff]" />
                <span>Меню</span>
                {totalAttentionAlerts > 0 && (
                  <span className="px-1.5 py-0.5 rounded-xs bg-[#2f63ff] text-white text-[10px] font-bold font-mono tabular-nums leading-none">
                    {totalAttentionAlerts}
                  </span>
                )}
              </button>

              <div className="flex items-center gap-2.5 min-w-0">
                <CurrentIcon className="w-4 h-4 text-[#2f63ff] shrink-0 hidden sm:block" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5d6270]">
                    <span className="truncate">{currentSection.groupLabel}</span>
                    {currentSection.alertCount !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-bold text-[#2f63ff] tabular-nums">
                          {currentSection.alertCount} в работе
                        </span>
                      </>
                    )}
                  </div>
                  <h1 className="text-base sm:text-lg font-bold text-[#111111] truncate leading-tight">
                    {currentSection.label}
                  </h1>
                </div>
              </div>
            </div>

            <p className="hidden xl:block text-xs text-[#5d6270] truncate max-w-md">
              {currentSection.desc}
            </p>
          </div>

          {/* Active Dashboard Screen */}
          <div>
            {activeTab === 'today' && <TodayView />}
            {activeTab === 'pvz' && <PickupPointsManagementView />}
            {activeTab === 'notifications' && <ScheduledNotificationsView />}
            {activeTab === 'telegram' && <TelegramSettingsView />}
            {activeTab === 'schedule' && <SchedulePlannerView />}
            {activeTab === 'swaps' && <ShiftSwapManagerView />}
            {activeTab === 'staff' && <StaffManagementView />}
            {activeTab === 'applications' && <ApplicationsView />}
            {activeTab === 'reports' && <ReportsView />}
            {activeTab === 'excel' && <ExcelExportView />}
          </div>
        </div>
      </div>

      {/* MOBILE / TABLET LEFT SLIDE-OVER DRAWER */}
      {isMobileDrawerOpen && (
        <div
          onClick={e => {
            if (e.target === e.currentTarget) setIsMobileDrawerOpen(false);
          }}
          className="lg:hidden fixed inset-0 bg-[#111111]/55 z-50 flex justify-start"
          role="dialog"
          aria-modal="true"
          aria-label="Разделы кабинета руководителя"
        >
          <aside className="w-[290px] max-w-[85vw] h-full bg-white border-r border-[#d9dbe0] flex flex-col text-[#111111]">
            <div className="px-4 py-3.5 border-b border-[#e5e7eb] bg-[#111111] text-white flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white">Разделы управления</div>
                <div className="text-[11px] text-white/70 truncate">{currentSection.label}</div>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="p-1.5 text-white/75 hover:text-white rounded hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Закрыть меню"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {renderSidebarNavItems(false, () => setIsMobileDrawerOpen(false))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
