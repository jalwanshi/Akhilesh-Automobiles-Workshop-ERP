import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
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
  X,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Lock,
  LogOut,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { WorkshopLogo } from './WorkshopLogo';
import { Drawer } from '../common/Modal';
import { useAuth } from '@/features/auth/AuthContext';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

const primaryNavItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
  { to: '/job-cards', label: 'Job Cards', icon: <Wrench className="w-5 h-5" /> },
  { to: '/customers', label: 'Customers & Bikes', icon: <Users className="w-5 h-5" /> },
  { to: '/inventory', label: 'Inventory', icon: <Package className="w-5 h-5" /> },
  { to: '/suppliers', label: 'Suppliers & Purchases', icon: <Truck className="w-5 h-5" /> },
  { to: '/billing', label: 'Billing & Payments', icon: <Receipt className="w-5 h-5" /> },
  { to: '/expenses', label: 'Expenses & Cashbook', icon: <Wallet className="w-5 h-5" /> },
  { to: '/reports', label: 'Reports', icon: <BarChart3 className="w-5 h-5" /> },
  { to: '/notifications', label: 'Notifications', icon: <Bell className="w-5 h-5" /> },
  { to: '/backups', label: 'Backup & Restore', icon: <HardDrive className="w-5 h-5" /> },
  { to: '/settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
];

export function AppShellFoundation({ children }: { children: React.ReactNode }) {
  const { pinConfig, lockScreen, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const toggleTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
  };

  return (
    <div className="min-h-screen flex bg-surface-canvas text-ink-primary">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col border-r border-border-subtle bg-surface-card transition-all duration-200 shrink-0',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-border-subtle">
          <WorkshopLogo compact={collapsed} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-control text-ink-muted hover:bg-surface-muted hover:text-ink-primary"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {primaryNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-control text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-yellow text-brand-black font-semibold'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary',
                  collapsed && 'justify-center px-2',
                )
              }
              title={collapsed ? item.label : undefined}
            >
              {item.icon}
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 sticky top-0 z-30 bg-surface-card border-b border-border-subtle px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-control text-ink-primary hover:bg-surface-muted"
            >
              {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="lg:hidden">
              <WorkshopLogo />
            </div>
            <span className="hidden lg:inline-block text-xs font-medium px-2.5 py-1 rounded-full bg-brand-yellow-soft text-brand-black dark:text-brand-yellow">
              Akhilesh Nishad • Owner
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="p-2.5 rounded-control border border-border-subtle bg-surface-card text-ink-secondary hover:text-ink-primary hover:bg-surface-muted"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {pinConfig.pinEnabled && (
              <button
                type="button"
                onClick={lockScreen}
                aria-label="Lock screen"
                title="Lock screen with PIN"
                className="p-2.5 rounded-control border border-border-subtle bg-surface-card text-ink-secondary hover:text-ink-primary hover:bg-surface-muted"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-control border border-border-subtle bg-surface-card text-xs font-medium text-status-danger hover:bg-status-danger-bg"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-surface-card border-t border-border-subtle grid grid-cols-5"
        aria-label="Mobile Navigation"
      >
        {primaryNavItems.slice(0, 4).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center justify-center gap-1 text-[11px] font-medium',
                isActive ? 'text-brand-black dark:text-brand-yellow font-semibold' : 'text-ink-muted',
              )
            }
          >
            {item.icon}
            <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-muted"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Navigation Drawer */}
      <Drawer
        isOpen={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        title="Akhilesh Automobiles"
        side="left"
      >
        <nav className="space-y-1">
          {primaryNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileDrawerOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-3 rounded-control text-sm font-medium',
                  isActive
                    ? 'bg-brand-yellow text-brand-black font-semibold'
                    : 'text-ink-secondary hover:bg-surface-muted',
                )
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </Drawer>
    </div>
  );
}
