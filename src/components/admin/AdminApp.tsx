import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PlatformRole } from '../../types';
import { navigate } from '../../utils/router';
import { BrandLogo } from '../common/BrandLogo';
import {
  AdminSectionId,
  GRANT_DURATION_OPTIONS,
  PLATFORM_ROLE_LABELS,
} from './adminUtils';
import { AdminOverviewTab } from './AdminOverviewTab';
import { AdminUsersTab } from './AdminUsersTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminSupportTab } from './AdminSupportTab';
import { AdminPricingTab } from './AdminPricingTab';
import { AdminPromosTab } from './AdminPromosTab';
import { AdminAuditTab } from './AdminAuditTab';
import { AdminBackupsTab } from './AdminBackupsTab';
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  CreditCard,
  DatabaseBackup,
  Eye,
  EyeOff,
  FileSearch,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Tag,
  Ticket,
  Users,
  X,
} from 'lucide-react';

interface NavGroup {
  groupLabel: string;
  items: Array<{
    id: AdminSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: PlatformRole[];
  }>;
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Операции и клиенты',
    items: [
      {
        id: 'overview',
        label: 'Обзор',
        icon: LayoutDashboard,
        roles: ['super_admin', 'admin', 'manager', 'support', 'content_manager', 'pricing_manager'],
      },
      {
        id: 'users',
        label: 'Клиенты и подписки',
        icon: Users,
        roles: ['super_admin', 'admin', 'manager', 'support'],
      },
      {
        id: 'orders',
        label: 'Платежи и счета',
        icon: CreditCard,
        roles: ['super_admin', 'admin', 'manager', 'pricing_manager'],
      },
      {
        id: 'support',
        label: 'Поддержка',
        icon: LifeBuoy,
        roles: ['super_admin', 'admin', 'manager', 'support', 'content_manager'],
      },
    ],
  },
  {
    groupLabel: 'Монетизация и скидки',
    items: [
      {
        id: 'pricing',
        label: 'Тарифы и цены',
        icon: SlidersHorizontal,
        roles: ['super_admin', 'admin', 'manager', 'support', 'content_manager', 'pricing_manager'],
      },
      {
        id: 'promos',
        label: 'Промокоды',
        icon: Tag,
        roles: ['super_admin', 'admin', 'pricing_manager', 'content_manager'],
      },
    ],
  },
  {
    groupLabel: 'Безопасность и система',
    items: [
      {
        id: 'audit',
        label: 'Журнал аудита',
        icon: FileSearch,
        roles: ['super_admin', 'admin'],
      },
      {
        id: 'backups',
        label: 'Бэкапы и БД',
        icon: DatabaseBackup,
        roles: ['super_admin', 'admin'],
      },
    ],
  },
];

const SIDEBAR_STORAGE_KEY = 'skladin_admin_sidebar_collapsed';

export const AdminApp: React.FC = () => {
  const { authStatus, authSession, apiFetch, login, logout, refreshAuth } = useApp();

  const [bootstrapChecked, setBootstrapChecked] = useState(false);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [bsName, setBsName] = useState('');
  const [bsEmail, setBsEmail] = useState('');
  const [bsPassword, setBsPassword] = useState('');
  const [bsBusy, setBsBusy] = useState(false);
  const [bsError, setBsError] = useState<string | null>(null);

  // Admin Login screen state
  const [loginInput, setLoginInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Shell layout state
  const [activeSection, setActiveSection] = useState<AdminSectionId>('overview');
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  });
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [unreadTickets, setUnreadTickets] = useState(0);

  // Slide-down Quick Grant Drawer
  const [grantDrawerOpen, setGrantDrawerOpen] = useState(false);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantTariff, setGrantTariff] = useState('business');
  const [grantDuration, setGrantDuration] = useState('1m');
  const [grantBusy, setGrantBusy] = useState(false);
  const [grantMessage, setGrantMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const platformRole = authSession?.platformRole || null;

  // Check first-run super_admin bootstrap status
  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/bootstrap-status', { credentials: 'include' })
      .then(r => r.json())
      .then(json => {
        if (!cancelled && json?.success) {
          setNeedsBootstrap(Boolean(json.needsBootstrap));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBootstrapChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [authSession?.staffId, authSession?.platformRole]);

  // Persist sidebar collapsed state
  const toggleSidebarCollapsed = useCallback(() => {
    setCollapsed(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      }
      return next;
    });
  }, []);

  // Keyboard shortcut Ctrl + \ to toggle sidebar, Escape to close grant drawer / mobile drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === '\\' || e.code === 'Backslash')) {
        e.preventDefault();
        toggleSidebarCollapsed();
      } else if (e.key === 'Escape') {
        if (grantDrawerOpen) setGrantDrawerOpen(false);
        if (mobileDrawerOpen) setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebarCollapsed, grantDrawerOpen, mobileDrawerOpen]);

  // Load admin topbar meta (unread ticket count)
  const loadMeta = useCallback(async () => {
    if (!platformRole) return;
    try {
      const res = await apiFetch('/api/admin/meta');
      const json = await res.json();
      if (res.ok && json?.success) {
        setUnreadTickets(Number(json.unreadTickets || 0));
      }
    } catch {
      // ignore
    }
  }, [apiFetch, platformRole]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta, refreshNonce]);

  const visibleNavGroups = useMemo(() => {
    if (!platformRole) return [];
    return ADMIN_NAV_GROUPS.map(g => ({
      ...g,
      items: g.items.filter(item => item.roles.includes(platformRole)),
    })).filter(g => g.items.length > 0);
  }, [platformRole]);

  // Ensure active section is allowed for current platformRole
  useEffect(() => {
    if (!platformRole || visibleNavGroups.length === 0) return;
    const allowedIds = visibleNavGroups.flatMap(g => g.items.map(i => i.id));
    if (!allowedIds.includes(activeSection)) {
      setActiveSection(allowedIds[0]);
    }
  }, [platformRole, visibleNavGroups, activeSection]);

  const handleBootstrapPromoteCurrent = async () => {
    setBsBusy(true);
    setBsError(null);
    try {
      const res = await apiFetch('/api/admin/bootstrap-claim', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setBsError(json?.error?.message || 'Не удалось назначить владельца платформы');
        return;
      }
      setNeedsBootstrap(false);
      await refreshAuth();
    } catch {
      setBsError('Ошибка сети при настройке владельца платформы');
    } finally {
      setBsBusy(false);
    }
  };

  const handleBootstrapCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBsBusy(true);
    setBsError(null);
    try {
      const res = await fetch('/api/admin/bootstrap-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: bsName.trim(),
          email: bsEmail.trim(),
          password: bsPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setBsError(json?.error?.message || 'Ошибка создания аккаунта владельца');
        return;
      }
      setNeedsBootstrap(false);
      await refreshAuth(json.token, json.csrfToken);
    } catch {
      setBsError('Ошибка соединения с сервером');
    } finally {
      setBsBusy(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const result = await login(loginInput, passwordInput);
      if (!result.success) {
        setLoginError(result.error || 'Неверный логин или пароль');
      }
    } finally {
      setLoginBusy(false);
    }
  };

  const handleQuickGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantEmail.trim()) return;
    setGrantBusy(true);
    setGrantMessage(null);
    try {
      const res = await apiFetch('/api/admin/subscriptions/grant', {
        method: 'POST',
        body: JSON.stringify({
          emailOrLogin: grantEmail.trim(),
          tariffId: grantTariff,
          durationKey: grantDuration,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setGrantMessage({ ok: false, text: json?.error?.message || 'Не удалось выдать подписку' });
        return;
      }
      setGrantMessage({
        ok: true,
        text: `Подписка успешно выдана для «${grantEmail.trim()}»`,
      });
      setGrantEmail('');
      setRefreshNonce(n => n + 1);
    } catch {
      setGrantMessage({ ok: false, text: 'Ошибка соединения при выдаче подписки' });
    } finally {
      setGrantBusy(false);
    }
  };

  // Loading gate
  if (authStatus === 'LOADING' || !bootstrapChecked) {
    return (
      <div className="min-h-screen bg-[#f7f9ff] flex flex-col items-center justify-center gap-3 text-[#111111]">
        <Loader2 className="w-7 h-7 animate-spin text-[#2f63ff]" />
        <span className="text-xs font-mono text-[#5d6270]">Проверка доступа к системе...</span>
      </div>
    );
  }

  // First-Run Super Admin Bootstrap Gate (ONLY shown when zero active super_admin exist)
  if (needsBootstrap && !platformRole) {
    return (
      <div className="min-h-screen bg-[#f7f9ff] text-[#111111] flex flex-col">
        <div className="h-12 bg-[#111111] text-white px-4 flex items-center justify-between border-b border-white/10">
          <a
            href="/"
            onClick={e => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-[#a9bcff]"
          >
            <BrandLogo className="w-5 h-5" />
            <span className="kv-font-display tracking-wider uppercase">SKLADIN</span>
          </a>
          <span className="text-xs font-mono text-white/70">Первичная настройка платформы</span>
        </div>

        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#d9dbe0] rounded-md p-6 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-mono font-bold text-[#2f63ff]">SUPER ADMIN SETUP</div>
              <h1 className="text-lg font-bold text-[#111111]">Назначение владельца платформы</h1>
              <p className="text-xs text-[#5d6270] leading-relaxed">
                В системе ещё не назначен ни один администратор платформы. Этот шаг доступен только при первом запуске.
              </p>
            </div>

            {bsError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{bsError}</span>
              </div>
            )}

            {authSession && authSession.role === 'manager' && (
              <div className="p-4 bg-[#f7f9ff] border border-[#2f63ff]/40 rounded space-y-3 text-xs">
                <div>
                  Вы вошли как <strong className="text-[#111111]">{authSession.name}</strong> ({authSession.email || authSession.login}).
                </div>
                <button
                  type="button"
                  disabled={bsBusy}
                  onClick={handleBootstrapPromoteCurrent}
                  className="w-full py-2.5 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white font-semibold rounded cursor-pointer"
                >
                  {bsBusy ? 'Назначение...' : 'Назначить текущий аккаунт владельцем (super_admin)'}
                </button>
              </div>
            )}

            <form onSubmit={handleBootstrapCreate} className="space-y-3 text-xs">
              <div className="font-semibold text-[#111111]">
                {authSession ? 'Или создайте отдельный аккаунт владельца:' : 'Создайте аккаунт владельца платформы:'}
              </div>
              <input
                type="text"
                required
                value={bsName}
                onChange={e => setBsName(e.target.value)}
                placeholder="Имя владельца"
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded"
              />
              <input
                type="email"
                required
                value={bsEmail}
                onChange={e => setBsEmail(e.target.value)}
                placeholder="owner@skladin.ru"
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded font-mono"
              />
              <input
                type="password"
                required
                minLength={8}
                value={bsPassword}
                onChange={e => setBsPassword(e.target.value)}
                placeholder="Пароль (минимум 8 символов)"
                className="w-full px-3 py-2 border border-[#d9dbe0] rounded font-mono"
              />
              <button
                type="submit"
                disabled={bsBusy}
                className="w-full py-2.5 bg-[#111111] hover:bg-[#2f63ff] text-white font-semibold rounded cursor-pointer"
              >
                {bsBusy ? 'Создание...' : 'Создать владельца и войти в /admin'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Unauthenticated Screen
  if (!authSession) {
    return (
      <div className="min-h-screen bg-[#f7f9ff] text-[#111111] flex flex-col">
        <div className="h-12 bg-[#111111] text-white px-4 flex items-center justify-between border-b border-white/10">
          <a
            href="/"
            onClick={e => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-[#a9bcff]"
          >
            <BrandLogo className="w-5 h-5" />
            <span className="kv-font-display tracking-wider uppercase">SKLADIN</span>
          </a>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs text-white/75 hover:text-white cursor-pointer"
          >
            На сайт
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#d9dbe0] rounded-md p-6 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-mono font-bold text-[#2f63ff]">УПРАВЛЕНИЕ СИСТЕМОЙ</div>
              <h1 className="text-lg font-bold text-[#111111]">Вход в панель администратора SKLADIN</h1>
              <p className="text-xs text-[#5d6270]">
                Доступ разрешён только сотрудникам и владельцу платформы с административной ролью.
              </p>
            </div>

            {loginError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <form onSubmit={handleAdminLogin} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#111111] mb-1">Email или логин</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={loginInput}
                  onChange={e => setLoginInput(e.target.value)}
                  placeholder="admin@company.ru"
                  className="w-full px-3 py-2 border border-[#d9dbe0] rounded font-mono focus:outline-none focus:border-[#2f63ff]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#111111] mb-1">Пароль</label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={passwordInput}
                    onChange={e => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 pr-9 py-2 border border-[#d9dbe0] rounded font-mono focus:outline-none focus:border-[#2f63ff]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(v => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5d6270] hover:text-[#111111] cursor-pointer"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={loginBusy}
                className="w-full py-2.5 bg-[#111111] hover:bg-[#2f63ff] text-white font-semibold rounded cursor-pointer"
              >
                {loginBusy ? 'Вход...' : 'Войти в панель'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Non-platform user ("Доступ ограничен")
  if (!platformRole) {
    return (
      <div className="min-h-screen bg-[#f7f9ff] text-[#111111] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#d9dbe0] rounded-md p-6 text-center space-y-4">
          <div className="w-12 h-12 mx-auto bg-[#f7f9ff] border border-[#d9dbe0] rounded flex items-center justify-center text-rose-600">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-[#111111]">Доступ ограничен</h1>
            <p className="text-xs text-[#5d6270] leading-relaxed">
              Аккаунт <strong>{authSession.name}</strong> не имеет роли администратора платформы SKLADIN. Для управления складом и сотрудниками перейдите в рабочий личный кабинет.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="px-4 py-2.5 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white text-xs font-semibold rounded cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Вернуться в Личный кабинет (/app)</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
              }}
              className="px-4 py-2.5 bg-white border border-[#d9dbe0] hover:border-[#111111] text-xs font-semibold text-[#111111] rounded cursor-pointer"
            >
              Сменить аккаунт
            </button>
          </div>
        </div>
      </div>
    );
  }

  const canQuickGrant = ['super_admin', 'admin', 'manager'].includes(platformRole);

  const renderSidebarNav = (isCollapsed: boolean, onSelect?: () => void) => (
    <nav className="py-3 space-y-5">
      {visibleNavGroups.map(group => (
        <div key={group.groupLabel} className="space-y-1 px-2">
          {!isCollapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#5d6270]">
              {group.groupLabel}
            </div>
          )}
          {group.items.map(item => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <div key={item.id} className="relative group">
                <button
                  type="button"
                  title={isCollapsed ? item.label : undefined}
                  onClick={() => {
                    setActiveSection(item.id);
                    onSelect?.();
                  }}
                  className={`w-full flex items-center ${
                    isCollapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-2.5 py-2'
                  } rounded text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#eef2ff] text-[#2f63ff] border border-[#c7d6ff]'
                      : 'text-[#111111] hover:bg-white border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#2f63ff]' : 'text-[#5d6270]'}`} />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!isCollapsed && item.id === 'support' && unreadTickets > 0 && (
                    <span className="font-mono tabular-nums text-[11px] font-bold text-[#2f63ff]">
                      {unreadTickets}
                    </span>
                  )}
                </button>
                {isCollapsed && (
                  <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 px-2.5 py-1 bg-[#111111] text-white text-[11px] font-medium rounded whitespace-nowrap shadow-sm">
                    {item.label}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#ffffff] text-[#111111] flex flex-col">
      {/* Top 48px Sticky Command Bar (#111111) */}
      <header className="sticky top-0 z-40 h-12 bg-[#111111] text-white border-b border-white/10 px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Mobile menu drawer button */}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="lg:hidden p-1.5 text-white/80 hover:text-white rounded cursor-pointer"
            aria-label="Открыть меню"
          >
            <Menu className="w-4 h-4" />
          </button>

          {/* Desktop collapse toggle */}
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            className="hidden lg:inline-flex p-1.5 text-white/80 hover:text-white rounded cursor-pointer"
            title="Свернуть/развернуть меню (Ctrl + \)"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          {/* Breadcrumbs */}
          <nav className="flex items-center gap-1.5 text-xs min-w-0">
            <a
              href="/"
              onClick={e => {
                e.preventDefault();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-[#a9bcff] shrink-0"
              title="Перейти на сайт SKLADIN"
            >
              <BrandLogo className="w-4 h-4" />
              <span className="hidden sm:inline">SKLADIN / На сайт</span>
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-white/35 shrink-0" />
            <a
              href="/app"
              onClick={e => {
                e.preventDefault();
                navigate('/app');
              }}
              className="text-white/75 hover:text-white hidden sm:inline shrink-0"
            >
              Личный кабинет
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-white/35 hidden sm:inline shrink-0" />
            <span className="font-semibold text-white truncate">Управление системой</span>
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Unread Support Tickets Counter */}
          {unreadTickets > 0 && (
            <button
              type="button"
              onClick={() => setActiveSection('support')}
              className="px-2.5 py-1 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white text-xs font-semibold rounded inline-flex items-center gap-1.5 cursor-pointer"
              title="Перейти к нерассмотренным обращениям"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Тикеты:</span>
              <span className="font-mono tabular-nums font-bold">{unreadTickets}</span>
            </button>
          )}

          {/* Quick Manual Subscription Grant Drawer Trigger */}
          {canQuickGrant && (
            <button
              type="button"
              onClick={() => {
                setGrantMessage(null);
                setGrantDrawerOpen(v => !v);
              }}
              className={`px-2.5 py-1 text-xs font-semibold rounded inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                grantDrawerOpen
                  ? 'bg-[#2f63ff] text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Выдать доступ</span>
            </button>
          )}

          {/* Sync */}
          <button
            type="button"
            onClick={() => setRefreshNonce(n => n + 1)}
            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white text-xs font-medium rounded inline-flex items-center gap-1.5 cursor-pointer border border-white/15"
            title="Синхронизация данных"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Синхронизация</span>
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/', { replace: true });
            }}
            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white text-xs font-medium rounded inline-flex items-center gap-1.5 cursor-pointer border border-white/15"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Выйти</span>
          </button>
        </div>
      </header>

      {/* Slide-down Quick Manual Grant Top Drawer */}
      {grantDrawerOpen && canQuickGrant && (
        <div className="bg-[#f7f9ff] border-b border-[#2f63ff] px-4 py-3.5">
          <form onSubmit={handleQuickGrant} className="max-w-6xl mx-auto space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#111111]">
                Быстрая ручная выдача подписки по Email или логину клиента
              </span>
              <button
                type="button"
                onClick={() => setGrantDrawerOpen(false)}
                className="text-[#5d6270] hover:text-[#111111] cursor-pointer"
                aria-label="Закрыть панель выдачи подписки"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={grantEmail}
                onChange={e => setGrantEmail(e.target.value)}
                placeholder="Email, телефон или логин руководителя..."
                className="sm:col-span-5 px-3 py-2 bg-white border border-[#d9dbe0] rounded font-mono focus:outline-none focus:border-[#2f63ff]"
              />
              <select
                value={grantTariff}
                onChange={e => setGrantTariff(e.target.value)}
                className="sm:col-span-3 px-3 py-2 bg-white border border-[#d9dbe0] rounded"
              >
                <option value="start">Тариф: Старт</option>
                <option value="business">Тариф: Бизнес</option>
                <option value="maximum">Тариф: Максимум</option>
              </select>
              <select
                value={grantDuration}
                onChange={e => setGrantDuration(e.target.value)}
                className="sm:col-span-2 px-3 py-2 bg-white border border-[#d9dbe0] rounded"
              >
                {GRANT_DURATION_OPTIONS.map(d => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={grantBusy}
                className="sm:col-span-2 py-2 bg-[#2f63ff] hover:bg-[#1f4fe0] text-white font-semibold rounded cursor-pointer"
              >
                {grantBusy ? 'Выдача...' : 'Активировать'}
              </button>
            </div>
            {grantMessage && (
              <div className={`text-xs font-medium ${grantMessage.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
                {grantMessage.text}
              </div>
            )}
          </form>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Sidebar (256px / 64px) */}
        <aside
          className={`hidden lg:flex flex-col justify-between bg-[#f7f9ff] border-r border-[#d9dbe0] shrink-0 transition-[width] duration-150 ${
            collapsed ? 'w-16' : 'w-64'
          }`}
        >
          {renderSidebarNav(collapsed)}

          <div className={`p-3 border-t border-[#d9dbe0] text-[11px] text-[#5d6270] ${collapsed ? 'text-center' : ''}`}>
            {!collapsed ? (
              <div className="space-y-0.5">
                <div className="font-bold text-[#111111] truncate">{authSession.name}</div>
                <div className="text-[#2f63ff] font-medium truncate">
                  {PLATFORM_ROLE_LABELS[platformRole] || platformRole}
                </div>
              </div>
            ) : (
              <div className="font-mono font-bold text-[#2f63ff]" title={`${authSession.name} (${platformRole})`}>
                {authSession.name.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileDrawerOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 bg-[#111111]/55 flex"
            onClick={e => {
              if (e.target === e.currentTarget) setMobileDrawerOpen(false);
            }}
          >
            <div className="w-64 bg-[#f7f9ff] border-r border-[#d9dbe0] h-full flex flex-col justify-between">
              <div>
                <div className="h-12 px-4 bg-[#111111] text-white flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider">Меню админки</span>
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="p-1 text-white/75 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {renderSidebarNav(false, () => setMobileDrawerOpen(false))}
              </div>
              <div className="p-3 border-t border-[#d9dbe0] text-xs">
                <div className="font-bold text-[#111111]">{authSession.name}</div>
                <div className="text-[#2f63ff]">{PLATFORM_ROLE_LABELS[platformRole] || platformRole}</div>
              </div>
            </div>
          </div>
        )}

        {/* Active Section Canvas */}
        <main className="flex-1 min-w-0 bg-[#ffffff] p-4 sm:p-6 lg:p-7 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            {activeSection === 'overview' && (
              <AdminOverviewTab
                platformRole={platformRole}
                refreshNonce={refreshNonce}
                onNavigateSection={setActiveSection}
              />
            )}
            {activeSection === 'users' && (
              <AdminUsersTab platformRole={platformRole} refreshNonce={refreshNonce} />
            )}
            {activeSection === 'orders' && (
              <AdminOrdersTab platformRole={platformRole} refreshNonce={refreshNonce} />
            )}
            {activeSection === 'support' && (
              <AdminSupportTab
                platformRole={platformRole}
                refreshNonce={refreshNonce}
                onTicketsChanged={loadMeta}
              />
            )}
            {activeSection === 'pricing' && (
              <AdminPricingTab platformRole={platformRole} refreshNonce={refreshNonce} />
            )}
            {activeSection === 'promos' && (
              <AdminPromosTab platformRole={platformRole} refreshNonce={refreshNonce} />
            )}
            {activeSection === 'audit' && <AdminAuditTab refreshNonce={refreshNonce} />}
            {activeSection === 'backups' && (
              <AdminBackupsTab platformRole={platformRole} refreshNonce={refreshNonce} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
