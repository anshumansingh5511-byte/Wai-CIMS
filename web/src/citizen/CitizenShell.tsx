import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useI18n } from '../i18n/I18nContext';
import { WaiEmblem } from '../components/WaiEmblem';

interface CitizenShellProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  mainClassName?: string;
}

export function CitizenSharedHeader() {
  const { t } = useI18n();
  const { data: status } = useQuery({
    queryKey: ['public', 'city-status'],
    queryFn: api.getCityStatus,
  });

  const online = status?.cameras_online ?? 98;
  const total = status?.cameras_total ?? 100;

  return (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30 px-page-margin py-gutter-md flex items-center justify-between gap-gutter-md">
      <Link to="/app" className="flex items-center gap-gutter-md">
        <WaiEmblem />
        <div>
          <p className="font-headline text-title-md text-on-surface leading-tight">{t('brandName')}</p>
          <p className="font-label text-label-sm text-on-surface-variant">{t('brandSubtitle')}</p>
        </div>
      </Link>
      <Link
        to="/app/health"
        className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm hover:opacity-90 transition-opacity duration-state-change"
      >
        <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
        <span className="tabular-nums">
          {online}/{total}
        </span>
      </Link>
    </header>
  );
}

export function CitizenShell({
  children,
  header,
  mainClassName = 'flex-1 px-page-margin pt-gutter-xl flex flex-col gap-section',
}: CitizenShellProps) {
  const { t } = useI18n();
  const location = useLocation();
  const path = location.pathname;

  const isHome = path === '/app' || path === '/app/' || path.startsWith('/app/health') || path.startsWith('/app/complaints');
  const isAlerts = path.startsWith('/app/alerts');
  const isReport = path.startsWith('/app/report');
  const isMap = path.startsWith('/app/map');
  const isProfile = path.startsWith('/app/profile') || path.startsWith('/app/login');

  const navItems = [
    { to: '/app', label: t('navHome'), icon: 'home', active: isHome },
    { to: '/app/alerts', label: t('navAlerts'), icon: 'notifications', active: isAlerts },
    { to: '/app/report', label: t('navReport'), icon: 'add_box', active: isReport },
    { to: '/app/map', label: t('navMap'), icon: 'map', active: isMap },
    { to: '/app/profile', label: t('navProfile'), icon: 'person', active: isProfile },
  ];

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col max-w-[430px] mx-auto pb-24">
      {header ?? <CitizenSharedHeader />}
      <main className={mainClassName}>{children}</main>
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest border-t border-outline-variant"
      >
        <div className="max-w-[430px] mx-auto grid grid-cols-5 h-16">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-gutter-xs transition-colors duration-state-change ${
                item.active ? 'text-primary' : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              <span
                className={`px-gutter-md py-gutter-xs rounded-full inline-flex items-center justify-center ${
                  item.active ? 'bg-primary-container' : ''
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[22px] ${
                    item.active ? 'material-symbols-filled' : ''
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
              </span>
              <span className={`font-label text-label-sm ${item.active ? 'font-semibold' : ''}`}>
                {item.label}
              </span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
