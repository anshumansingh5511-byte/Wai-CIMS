import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { WaiEmblem } from '../components/WaiEmblem';

interface OpsShellProps {
  children: React.ReactNode;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  mainClassName?: string;
}

export function OpsShell({
  children,
  searchPlaceholder = 'Search cameras, wards, or event IDs...',
  searchValue,
  onSearchChange,
  mainClassName = 'flex-1 p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-xl',
}: OpsShellProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState('');

  const { data: stats } = useQuery({
    queryKey: ['ops', 'stats'],
    queryFn: api.getOpsStats,
  });

  const pendingCount = stats?.pending_review_count ?? 5;
  const openComplaintsCount = stats?.open_complaints_count ?? 12;

  const path = location.pathname;
  const initials = user?.name
    ? user.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'OP';

  const navItems = [
    { to: '/ops', label: 'Overview', icon: 'dashboard', active: path === '/ops' || path === '/ops/' },
    { to: '/ops/cameras', label: 'Live Cameras', icon: 'videocam', active: path === '/ops/cameras' },
    {
      to: '/ops/events',
      label: 'AI Abnormality Events',
      icon: 'smart_toy',
      active: path === '/ops/events',
      badge: pendingCount,
      badgeCls: 'bg-warning-container text-on-warning-container',
    },
    {
      to: '/ops/reports',
      label: 'Citizen Reports',
      icon: 'assignment',
      active: path === '/ops/reports',
      badge: openComplaintsCount,
      badgeCls: 'bg-surface-container text-on-surface',
    },
    {
      to: '/ops/health',
      label: 'Camera Health',
      icon: 'monitor_heart',
      active: path === '/ops/health' && location.hash !== '#reports',
    },
    {
      to: '/ops/health#reports',
      label: 'Reports',
      icon: 'summarize',
      active: path === '/ops/health' && location.hash === '#reports',
    },
    { to: '/ops/settings', label: 'Settings', icon: 'settings', active: path === '/ops/settings' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/ops/login');
  };

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col lg:flex-row">
      {/* Left Sidebar */}
      <aside
        id="cmd-sidebar"
        className={`${
          mobileMenuOpen ? 'fixed inset-y-0 left-0 z-50 flex flex-col w-64' : 'hidden'
        } lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-surface-container-lowest border-r border-outline-variant min-h-screen`}
      >
        <div className="px-gutter-lg py-gutter-lg border-b border-outline-variant flex items-center justify-between gap-gutter-md">
          <Link to="/ops" className="flex items-center gap-gutter-md">
            <WaiEmblem />
            <div>
              <p className="font-headline text-title-md text-on-surface leading-tight">Wai CIMS</p>
              <p className="font-label text-label-sm text-on-surface-variant">Command Center</p>
            </div>
          </Link>
          {mobileMenuOpen && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-on-surface-variant"
              aria-label="Close navigation"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          )}
        </div>

        <nav aria-label="Command center navigation" className="flex-1 p-gutter-md flex flex-col gap-gutter-xs">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              aria-current={item.active ? 'page' : undefined}
              className={`flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded font-label text-label-md transition-colors duration-state-change ${
                item.active
                  ? 'bg-primary-container text-on-primary-container'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <span className="flex items-center gap-gutter-md">
                <span
                  className={`material-symbols-outlined text-[20px] ${
                    item.active ? 'material-symbols-filled' : ''
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </span>
              {typeof item.badge === 'number' && (
                <span
                  className={`px-gutter-xs py-0.5 rounded-full font-label text-label-sm tabular-nums ${item.badgeCls}`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="p-gutter-lg border-t border-outline-variant bg-surface-container-low flex items-center justify-between gap-gutter-sm">
          <div>
            <p className="font-label text-label-sm text-on-surface">Control Room 1 · Wai</p>
            <p className="font-body text-body-md text-on-surface-variant">Shift A · 07:00 – 15:00</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-gutter-xs rounded text-on-surface-variant hover:text-error hover:bg-error-container transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              logout
            </span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-20 px-gutter-lg lg:px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md flex-1 max-w-md">
            <button
              type="button"
              id="menu-toggle"
              aria-label="Toggle navigation"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-outline-variant text-on-surface"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>
            <div className="relative flex-1">
              <span
                className="absolute left-gutter-md top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
                aria-hidden="true"
              >
                <span className="material-symbols-outlined text-[18px]">search</span>
              </span>
              <input
                type="search"
                value={searchValue !== undefined ? searchValue : localSearch}
                onChange={(e) => {
                  if (onSearchChange) onSearchChange(e.target.value);
                  else setLocalSearch(e.target.value);
                }}
                placeholder={searchPlaceholder}
                className="w-full min-h-[40px] pl-9 pr-gutter-md py-gutter-xs rounded bg-surface-container-low border border-outline-variant text-on-surface font-body text-body-md placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="flex items-center gap-gutter-md">
            <Link
              to="/ops/events"
              aria-label={`${pendingCount} pending notifications`}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                notifications
              </span>
              <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-error text-on-error font-label text-label-sm inline-flex items-center justify-center tabular-nums">
                {pendingCount}
              </span>
            </Link>
            <div className="hidden sm:flex items-center gap-gutter-sm pl-gutter-sm border-l border-outline-variant">
              <span className="w-9 h-9 rounded-full bg-primary text-on-primary inline-flex items-center justify-center font-label text-label-md">
                {initials}
              </span>
              <div>
                <p className="font-label text-label-md text-on-surface leading-tight">
                  {user?.name || 'Suresh Kulkarni'}
                </p>
                <p className="font-label text-label-sm text-on-surface-variant">
                  {user?.title || (user?.role === 'admin' ? 'Chief Municipal Officer' : 'Senior Operator')}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className={mainClassName}>{children}</main>
      </div>
    </div>
  );
}
