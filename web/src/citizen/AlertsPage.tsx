import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useI18n } from '../i18n/I18nContext';
import { EmptyCard, ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatEventStatusLabel, formatShortTime } from '../utils/formatters';
import { CitizenShell } from './CitizenShell';

export function AlertsPage() {
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState<string>('all');

  const {
    data: alerts,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['public', 'alerts', filter],
    queryFn: () => api.getPublicAlerts(filter),
  });

  const filters = [
    { key: 'all', label: t('filterAll') },
    { key: 'traffic', label: t('filterTraffic') },
    { key: 'waste', label: t('filterWaste') },
    { key: 'water', label: t('filterWater') },
    { key: 'safety', label: t('filterSafety') },
    { key: 'infrastructure', label: t('filterInfrastructure') },
  ];

  return (
    <CitizenShell mainClassName="flex-1 px-page-margin pt-gutter-xl flex flex-col gap-gutter-lg">
      <section>
        <h1 className="font-headline text-headline-lg text-on-surface">{t('cityAlerts')}</h1>
        <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
          {t('cityAlertsSubtitle')}
        </p>
      </section>

      {/* Filter Chips */}
      <section aria-label="Filter alerts by category" className="-mx-page-margin px-page-margin overflow-x-auto">
        <div className="flex items-center gap-gutter-sm pb-gutter-xs">
          {filters.map((item) => {
            const active = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(item.key)}
                className={`shrink-0 inline-flex items-center justify-center min-h-[40px] px-gutter-lg py-gutter-xs rounded-full font-label text-label-md transition-colors duration-state-change ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest text-on-surface border border-outline-variant hover:border-primary'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Alert Cards */}
      <section aria-label="Alert feed" className="flex flex-col gap-gutter-md">
        {isLoading ? (
          <>
            <LoadingCard lines={3} />
            <LoadingCard lines={3} />
          </>
        ) : isError ? (
          <ErrorCard onRetry={() => void refetch()} />
        ) : !alerts || alerts.length === 0 ? (
          <EmptyCard
            icon="notifications_off"
            title={t('noAlertsTitle')}
            description={t('noAlertsBody')}
          />
        ) : (
          alerts.map((alert) => {
            const isResolved = alert.status === 'resolved';
            const isCritical = !isResolved && alert.severity === 'critical';
            const sevBadge = isResolved
              ? {
                  cls: 'bg-success-container text-on-success-container',
                  icon: 'check_circle',
                  label: t('resolved'),
                }
              : isCritical
                ? {
                    cls: 'bg-error-container text-on-error-container',
                    icon: 'error',
                    label: 'Critical',
                  }
                : {
                    cls: 'bg-warning-container text-on-warning-container',
                    icon: 'warning',
                    label: 'Warning',
                  };

            return (
              <Link
                key={alert.id}
                to={`/app/alerts/${alert.id}`}
                className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md hover:border-primary transition-colors duration-state-change"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    <span
                      role="status"
                      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${sevBadge.cls}`}
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        {sevBadge.icon}
                      </span>
                      <span>{sevBadge.label}</span>
                    </span>
                    <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-full bg-surface-container-low text-on-surface font-label text-label-sm">
                      {formatEventStatusLabel(alert.status, true)}
                    </span>
                  </div>
                  <span className="font-label text-label-sm text-on-surface-variant tabular-nums shrink-0">
                    {formatShortTime(alert.created_at)}
                  </span>
                </div>

                <div className="flex gap-gutter-md items-start">
                  <img
                    src={alert.snapshot_url}
                    alt={alert.title}
                    className="w-24 h-20 object-cover rounded-sm border border-outline-variant shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                    <h2 className="font-title text-title-md text-on-surface">
                      {lang === 'mr' && alert.title_mr ? alert.title_mr : alert.title}
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant flex items-center gap-gutter-xs">
                      <span className="material-symbols-outlined text-[16px] text-primary shrink-0" aria-hidden="true">
                        location_on
                      </span>
                      <span>{alert.area}</span>
                    </p>
                  </div>
                </div>

                <footer className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-xs">
                  <span className="font-label text-label-sm text-on-surface-variant flex items-center gap-gutter-xs">
                    <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
                      smart_toy
                    </span>
                    {t('detectedByAi')}
                  </span>
                  {alert.verified_by_operator && (
                    <span className="font-label text-label-sm text-on-success-container flex items-center gap-gutter-xs">
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        verified
                      </span>
                      {t('verifiedByOperator')}
                    </span>
                  )}
                </footer>
              </Link>
            );
          })
        )}
      </section>
    </CitizenShell>
  );
}
