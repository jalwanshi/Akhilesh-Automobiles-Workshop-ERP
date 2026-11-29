import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Wrench,
  Users,
  Package,
  Truck,
  Receipt,
  Wallet,
  BarChart3,
  Bell,
  HardDrive,
  Settings,
  Menu,
  ChevronLeft,
  ChevronRight,
  Lock,
  LogOut,
  Search,
  Languages,
  UserCircle2,
  ChevronDown,
  Wifi,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { BUSINESS_INFO } from '@/constants/business';
import { useAuth } from '@/features/auth/AuthContext';
import { usePreferences } from '@/app/PreferencesContext';
import { useSync } from '@/features/offline/SyncContext';
import { WorkshopLogo } from './WorkshopLogo';
import logoImg from '@/assets/logo.png';
import { Drawer, Modal } from '../common/Modal';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/dexie';
import {
  runGlobalSearch,
  type GlobalSearchResult,
} from '@/features/search/globalSearchService';
import { Badge } from '../common/Card';

export interface NavItem {
  to: string;
  labelKey: string;
  icon: React.ReactNode;
  section: 'Workshop' | 'Stock & Supply' | 'Finance' | 'System';
}

const navItems: NavItem[] = [
  { to: '/', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="w-[18px] h-[18px]" />, section: 'Workshop' },
  { to: '/job-cards', labelKey: 'nav.jobCards', icon: <Wrench className="w-[18px] h-[18px]" />, section: 'Workshop' },
  { to: '/customers', labelKey: 'nav.customers', icon: <Users className="w-[18px] h-[18px]" />, section: 'Workshop' },
  { to: '/inventory', labelKey: 'nav.inventory', icon: <Package className="w-[18px] h-[18px]" />, section: 'Stock & Supply' },
  { to: '/suppliers', labelKey: 'nav.suppliers', icon: <Truck className="w-[18px] h-[18px]" />, section: 'Stock & Supply' },
  { to: '/billing', labelKey: 'nav.billing', icon: <Receipt className="w-[18px] h-[18px]" />, section: 'Finance' },
  { to: '/expenses', labelKey: 'nav.expenses', icon: <Wallet className="w-[18px] h-[18px]" />, section: 'Finance' },
  { to: '/reports', labelKey: 'nav.reports', icon: <BarChart3 className="w-[18px] h-[18px]" />, section: 'Finance' },
  { to: '/notifications', labelKey: 'nav.notifications', icon: <Bell className="w-[18px] h-[18px]" />, section: 'System' },
  { to: '/backups', labelKey: 'nav.backups', icon: <HardDrive className="w-[18px] h-[18px]" />, section: 'System' },
  { to: '/settings', labelKey: 'nav.settings', icon: <Settings className="w-[18px] h-[18px]" />, section: 'System' },
];

const NAV_SECTIONS: NavItem['section'][] = ['Workshop', 'Stock & Supply', 'Finance', 'System'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, pinConfig, lockScreen, logout } = useAuth();
  const { language, toggleLanguage, t } = usePreferences();
  const { isOnline, isSyncing, pendingCount, conflictCount } = useSync();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [ownerMenuOpen, setOwnerMenuOpen] = useState(false);

  const unreadNotifs = useLiveQuery(
    () => db.notifications.filter((n) => !n.read).toArray(),
    [],
    [],
  );

  const notifRef = useRef<HTMLDivElement>(null);
  const ownerMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      void runGlobalSearch(searchQuery)
        .then((res) => {
          if (active) setSearchResults(res);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchOpen, searchQuery]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (ownerMenuRef.current && !ownerMenuRef.current.contains(e.target as Node)) {
        setOwnerMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const quickSearchTargets = [
    { label: 'Job Cards', to: '/job-cards', keywords: 'job card bike repair wash' },
    { label: 'Customers & Bikes', to: '/customers', keywords: 'customer mobile bike reg' },
    { label: 'Inventory & Spare Parts', to: '/inventory', keywords: 'stock sku product part oil' },
    { label: 'Billing & Invoices', to: '/billing', keywords: 'invoice bill gst payment receipt' },
    { label: 'Suppliers & Purchases', to: '/suppliers', keywords: 'supplier purchase payable' },
    { label: 'Expenses & Cashbook', to: '/expenses', keywords: 'expense cashbook daily closing' },
  ].filter(
    (item) =>
      !searchQuery.trim() ||
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.keywords.includes(searchQuery.toLowerCase()),
  );

  const todayFormatted = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="fixed inset-0 lg:static lg:h-[100dvh] w-full overflow-hidden flex bg-surface-canvas text-ink-primary print:static print:h-auto print:overflow-visible">
      {/* Fixed Automotive Dark Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col h-full bg-surface-sidebar text-white border-r border-neutral-800/80 transition-all duration-200 shrink-0 no-print relative z-40',
          collapsed ? 'w-[76px]' : 'w-[252px]',
        )}
      >
        <div className="h-[3px] bg-brand-yellow w-full shrink-0" />
        <div className="h-16 px-3.5 flex items-center justify-between border-b border-neutral-800/80 gap-2 shrink-0">
          <div className="flex items-center justify-center min-w-0 flex-1">
            <img
              src={logoImg}
              alt="Akhilesh Automobiles"
              className={cn(
                'object-contain transition-all duration-200',
                collapsed ? 'h-8 w-10 mx-auto' : 'h-12 w-auto max-w-[175px]',
              )}
            />
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-control text-neutral-400 hover:bg-white/10 hover:text-white transition-colors shrink-0"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto" aria-label="Primary Navigation">
          {NAV_SECTIONS.map((section) => {
            const sectionItems = navItems.filter((item) => item.section === section);
            return (
              <div key={section} className="space-y-0.5">
                {!collapsed && (
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
                    {section}
                  </p>
                )}
                {sectionItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-all duration-150',
                        isActive
                          ? 'bg-brand-yellow text-brand-black font-semibold shadow-[0_4px_14px_rgba(245,196,0,0.28)]'
                          : 'text-neutral-400 hover:bg-white/[0.06] hover:text-white',
                        collapsed && 'justify-center px-2',
                      )
                    }
                    title={collapsed ? t(item.labelKey) : undefined}
                  >
                    {item.icon}
                    {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        {!collapsed ? (
          <div className="p-3 space-y-2.5 shrink-0 border-t border-neutral-800/80">
            <div className="rounded-xl bg-[#15181e] border border-brand-yellow/35 p-3 text-center space-y-2">
              <div className="w-8 h-8 rounded-lg bg-brand-yellow/15 text-brand-yellow flex items-center justify-center mx-auto">
                <Wrench className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white leading-tight">Quick Job Entry</p>
                <p className="text-[10px] text-neutral-400 mt-0.5">Create bike service card</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/job-cards/new')}
                className="w-full py-1.5 px-3 rounded-lg bg-brand-yellow hover:bg-brand-yellow-hover text-brand-black text-[11px] font-bold transition-colors cursor-pointer"
              >
                New Job Card →
              </button>
            </div>
            <p className="text-[10px] text-neutral-500 text-center">
              © {new Date().getFullYear()} {BUSINESS_INFO.name}
            </p>
          </div>
        ) : (
          <div className="p-2.5 border-t border-neutral-800/80 flex justify-center shrink-0">
            <button
              type="button"
              onClick={() => navigate('/job-cards/new')}
              title="New Job Card"
              className="w-10 h-10 rounded-lg bg-brand-yellow text-brand-black flex items-center justify-center hover:bg-brand-yellow-hover transition-colors"
            >
              <Wrench className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area (Fixed Header + Scrollable Body + Fixed Mobile Bottom Nav) */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden print:h-auto print:overflow-visible">
        {/* Top Utility Header (Edge-to-Edge with iOS/Android Safe Area) */}
        <header className="shrink-0 z-30 bg-surface-card/95 backdrop-blur-md border-b border-border-subtle pt-[env(safe-area-inset-top)] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:px-4 lg:px-6 no-print">
          <div className="h-14 lg:h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Go to Dashboard"
                className="lg:hidden flex items-center min-w-0 rounded-control focus:outline-none active:scale-95 transition-transform"
              >
                <WorkshopLogo compact />
              </button>

              {/* Global Search Trigger */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="hidden sm:flex items-center gap-2.5 h-9 px-3 rounded-control border border-border-subtle bg-surface-canvas text-ink-muted hover:text-ink-primary hover:border-border-strong text-xs sm:text-sm w-56 md:w-80 transition-colors"
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="truncate flex-1 text-left">{t('header.searchPlaceholder')}</span>
                <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-surface-card border border-border-subtle rounded text-ink-secondary">
                  ⌘K
                </kbd>
              </button>

              <span className="hidden xl:inline-flex items-center px-2.5 py-1 rounded-control bg-surface-muted/70 text-[11px] font-medium text-ink-muted tabular-nums">
                {todayFormatted}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Online / Offline & Sync Status Pill */}
              <button
                type="button"
                onClick={() => navigate('/sync-conflicts')}
                title="Offline Sync & Conflicts"
                className={cn(
                  'h-9 w-9 md:w-auto md:px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors',
                  conflictCount > 0
                    ? 'border-status-danger/40 bg-status-danger-bg text-status-danger'
                    : !isOnline
                      ? 'border-status-warning/40 bg-status-warning-bg text-status-warning'
                      : 'border-border-subtle bg-surface-muted/40 text-status-success hover:bg-surface-muted',
                )}
              >
                {isSyncing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : isOnline ? (
                  <Wifi className="w-3.5 h-3.5" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5" />
                )}
                <span className="hidden md:inline tabular-nums">
                  {conflictCount > 0
                    ? `${conflictCount} Conflict`
                    : isOnline
                      ? pendingCount > 0
                        ? `Sync (${pendingCount})`
                        : 'Online'
                      : `Offline (${pendingCount})`}
                </span>
              </button>

              {/* Mobile Search Icon */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Global search"
                className="sm:hidden h-9 w-9 rounded-xl border border-border-subtle bg-surface-muted/40 text-ink-secondary hover:text-ink-primary flex items-center justify-center transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Language Switch (visible sm+, also in Owner Menu on mobile) */}
              <button
                type="button"
                onClick={toggleLanguage}
                aria-label="Switch language"
                title="Switch English / Hindi"
                className="hidden sm:inline-flex h-9 px-2.5 rounded-xl border border-border-subtle bg-surface-muted/40 text-xs font-semibold text-ink-primary hover:bg-surface-muted items-center gap-1.5 transition-colors"
              >
                <Languages className="w-3.5 h-3.5 text-brand-yellow" />
                <span>{language.toUpperCase()}</span>
              </button>

              {/* Notifications Dropdown */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label={t('header.notifications')}
                  className="h-9 w-9 rounded-xl border border-border-subtle bg-surface-muted/40 text-ink-secondary hover:text-ink-primary hover:bg-surface-muted flex items-center justify-center relative transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifs.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-status-danger text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadNotifs.length > 9 ? '9+' : unreadNotifs.length}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[calc(3.75rem+env(safe-area-inset-top))] sm:top-auto sm:mt-2 sm:w-72 bg-surface-card border border-border-subtle rounded-card shadow-elevated p-4 z-40 animate-modal-enter">
                    <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
                      <span className="text-xs font-semibold uppercase tracking-wide text-ink-primary">
                        {t('header.notifications')} ({unreadNotifs.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/notifications');
                        }}
                        className="text-xs font-medium text-ink-primary hover:underline"
                      >
                        View all
                      </button>
                    </div>
                    {unreadNotifs.length === 0 ? (
                      <p className="text-xs text-ink-muted py-4 text-center">
                        {t('header.noNotifications')}
                      </p>
                    ) : (
                      <ul className="divide-y divide-border-subtle max-h-56 overflow-y-auto">
                        {unreadNotifs.slice(0, 5).map((n) => (
                          <li
                            key={n.id}
                            onClick={() => {
                              setNotifOpen(false);
                              navigate(n.relatedRoute || '/notifications');
                            }}
                            className="py-2 text-xs cursor-pointer hover:bg-surface-muted/40 rounded px-1"
                          >
                            <p className="font-semibold text-ink-primary">{n.title}</p>
                            <p className="text-ink-muted truncate">{n.message}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Owner Menu */}
              <div className="relative" ref={ownerMenuRef}>
                <button
                  type="button"
                  onClick={() => setOwnerMenuOpen((o) => !o)}
                  aria-label="Owner menu"
                  className="h-9 px-2 sm:px-2.5 rounded-xl border border-border-subtle bg-surface-muted/40 hover:bg-surface-muted flex items-center gap-1.5 sm:gap-2 transition-colors"
                >
                  <UserCircle2 className="w-4 h-4 text-brand-yellow shrink-0" />
                  <span className="hidden md:inline text-xs font-semibold text-ink-primary">
                    {BUSINESS_INFO.owner}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-ink-muted" />
                </button>
                {ownerMenuOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-surface-card border border-border-subtle rounded-card shadow-elevated p-2 z-40 space-y-1 animate-modal-enter">
                    <div className="px-3 py-2 border-b border-border-subtle">
                      <p className="text-xs font-bold text-ink-primary">{BUSINESS_INFO.owner}</p>
                      <p className="text-[11px] text-ink-muted truncate">
                        {user?.email ?? BUSINESS_INFO.email}
                      </p>
                    </div>
                    <div className="sm:hidden px-1 py-1 border-b border-border-subtle">
                      <button
                        type="button"
                        onClick={toggleLanguage}
                        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-control bg-surface-muted/60 text-xs font-semibold text-ink-primary"
                      >
                        <Languages className="w-3.5 h-3.5 text-brand-yellow" />
                        <span>Language: {language.toUpperCase()}</span>
                      </button>
                    </div>
                    {pinConfig.pinEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          setOwnerMenuOpen(false);
                          lockScreen();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-xs font-medium text-ink-primary hover:bg-surface-muted"
                      >
                        <Lock className="w-4 h-4" />
                        <span>{t('header.lockScreen')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOwnerMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-xs font-medium text-ink-primary hover:bg-surface-muted"
                    >
                      <Settings className="w-4 h-4" />
                      <span>{t('nav.settings')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOwnerMenuOpen(false);
                        void logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-xs font-medium text-status-danger hover:bg-status-danger-bg"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('header.signOut')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain px-3 py-3 sm:p-4 lg:p-6 pb-4 print:overflow-visible">
          <div key={location.pathname} className="max-w-[1440px] w-full mx-auto animate-page-enter">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation (Flush edge-to-edge native mobile tab bar) */}
        <nav
          className="lg:hidden shrink-0 z-30 w-full bg-surface-card/95 backdrop-blur-md border-t border-border-subtle pb-[max(2px,calc(env(safe-area-inset-bottom)-26px))] no-print"
          aria-label="Mobile Navigation"
        >
          <div className="h-[54px] w-full grid grid-cols-5">
            {navItems.slice(0, 4).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative flex flex-col items-center justify-center gap-1 text-[10px] leading-none font-medium transition-colors',
                    isActive
                      ? 'text-brand-black dark:text-brand-yellow font-semibold bg-brand-yellow/[0.07]'
                      : 'text-ink-muted hover:text-ink-primary',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-[2.5px] rounded-b-full bg-brand-yellow" />
                    )}
                    {item.icon}
                    <span className="truncate max-w-[68px]">{t(item.labelKey).split(' ')[0]}</span>
                  </>
                )}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="flex flex-col items-center justify-center gap-1 text-[10px] leading-none font-medium text-ink-muted hover:text-ink-primary transition-colors"
            >
              <Menu className="w-[18px] h-[18px]" />
              <span>More</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile Drawer Navigation */}
      <Drawer
        isOpen={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title="Akhilesh Automobile"
        side="left"
      >
        <nav className="space-y-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section} className="space-y-1">
              <p className="px-3 text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                {section}
              </p>
              {navItems
                .filter((item) => item.section === section)
                .map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-control text-sm font-medium min-h-[44px] transition-colors',
                        isActive
                          ? 'bg-brand-yellow text-brand-black font-semibold'
                          : 'text-ink-secondary hover:bg-surface-muted',
                      )
                    }
                  >
                    {item.icon}
                    <span>{t(item.labelKey)}</span>
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>
      </Drawer>

      {/* Global Search Modal */}
      <Modal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global Workshop Search"
        size="md"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('header.searchPlaceholder')}
              autoFocus
              className="w-full h-10 pl-10 pr-3 rounded-control border border-border-subtle bg-surface-canvas text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-brand-yellow/40 focus:border-brand-yellow"
            />
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {searchQuery.trim().length >= 2 ? (
              searching ? (
                <p className="text-xs text-ink-muted py-4 text-center">Searching...</p>
              ) : searchResults.length === 0 ? (
                <p className="text-xs text-ink-muted py-4 text-center">
                  No matching records found for &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={`${res.recordType}-${res.id}`}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                      navigate(res.route);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-control border border-border-subtle hover:bg-surface-muted flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="yellow">{res.recordType}</Badge>
                        <span className="font-semibold text-sm truncate">{res.identifier}</span>
                      </div>
                      <p className="text-xs text-ink-muted truncate mt-0.5">{res.details}</p>
                    </div>
                    <div className="text-right shrink-0 text-[11px] text-ink-muted">
                      <p className="font-medium text-ink-primary">{res.status}</p>
                      <p>{res.dateLabel}</p>
                    </div>
                  </button>
                ))
              )
            ) : (
              <>
                <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider px-1">
                  Jump to Module
                </p>
                {quickSearchTargets.map((target) => (
                  <button
                    key={target.to}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                      navigate(target.to);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-control text-sm font-medium text-ink-primary hover:bg-surface-muted flex items-center justify-between transition-colors"
                  >
                    <span>{target.label}</span>
                    <span className="text-xs text-ink-muted">Open →</span>
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
