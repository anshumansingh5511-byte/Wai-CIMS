import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useI18n } from '../i18n/I18nContext';
import { ErrorCard, LoadingCard } from '../components/StatusViews';
import { CitizenShell } from './CitizenShell';

export function CityHealthPage() {
  const { t } = useI18n();

  const {
    data: health,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['public', 'health'],
    queryFn: api.getCityHealth,
  });

  const header = (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30 px-page-margin py-gutter-md flex items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-md">
        <Link
          to="/app"
          aria-label="Back to home"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            arrow_back
          </span>
        </Link>
        <div>
          <h1 className="font-headline text-title-md text-on-surface leading-tight">
            {t('cityHealth')}
          </h1>
          <p className="font-label text-label-sm text-on-surface-variant">{t('cityHealthSub')}</p>
        </div>
      </div>
      <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
        {t('normalBadge')}
      </span>
    </header>
  );

  const maxTrend = Math.max(
    1,
    ...(health?.seven_day_trend.flatMap((d) => [d.detected, d.resolved]) ?? [1]),
  );

  return (
    <CitizenShell header={header}>
      {isLoading ? (
        <>
          <LoadingCard lines={3} />
          <LoadingCard lines={4} />
        </>
      ) : isError || !health ? (
        <ErrorCard onRetry={() => void refetch()} />
      ) : (
        <>
          {/* 4 Key Metrics Grid */}
          <section aria-label="City health metrics">
            <div className="grid grid-cols-2 gap-gutter-md items-stretch">
              <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface-variant">
                  {t('camerasOnlineCard')}
                </span>
                <div>
                  <p className="font-headline text-display-lg-mobile text-primary tabular-nums">
                    {health.cameras_online}/{health.cameras_total}
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {health.cameras_maintenance} under maintenance
                  </p>
                </div>
              </article>

              <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface-variant">
                  {t('detectedTodayCard')}
                </span>
                <div>
                  <p className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                    {health.detected_today}
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant">
                    AI + citizen reports
                  </p>
                </div>
              </article>

              <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface-variant">
                  {t('eventsResolvedCard')}
                </span>
                <div>
                  <p className="font-headline text-display-lg-mobile text-success tabular-nums">
                    {health.events_resolved}
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {health.resolution_rate_percent}% resolution rate
                  </p>
                </div>
              </article>

              <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface-variant">
                  {t('avgResponseCard')}
                </span>
                <div>
                  <p className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                    {health.avg_response_minutes}m
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant">
                    6 mins faster than avg
                  </p>
                </div>
              </article>
            </div>
          </section>

          {/* Chart 1: Events by Category */}
          <section
            aria-labelledby="cat-chart-heading"
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-lg"
          >
            <div className="flex items-baseline justify-between">
              <h2 id="cat-chart-heading" className="font-headline text-headline-md text-on-surface">
                {t('todaysEventsByCategory')}
              </h2>
              <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                {health.detected_today} total
              </span>
            </div>

            <div className="flex flex-col gap-gutter-md">
              {health.categories.map((cat, idx) => (
                <div key={cat.category}>
                  <div className="flex justify-between font-label text-label-md mb-gutter-xs">
                    <span className="text-on-surface">{cat.label}</span>
                    <span className="text-on-surface-variant tabular-nums">{cat.count}</span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className={`h-full rounded-full ${idx < 2 ? 'bg-primary' : 'bg-secondary'}`}
                      style={{ width: `${Math.max(8, cat.percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Chart 2: 7-Day Resolution Trend */}
          <section
            aria-labelledby="trend-chart-heading"
            className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-lg"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
              <h2 id="trend-chart-heading" className="font-headline text-headline-md text-on-surface">
                {t('sevenDayTrend')}
              </h2>
              <div className="flex items-center gap-gutter-md font-label text-label-sm text-on-surface-variant shrink-0">
                <span className="inline-flex items-center gap-gutter-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                  {t('resolved')}
                </span>
                <span className="inline-flex items-center gap-gutter-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                  {t('detected')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-gutter-sm items-end h-36 pt-gutter-md">
              {health.seven_day_trend.map((d, idx) => {
                const isLast = idx === health.seven_day_trend.length - 1;
                const detH = Math.max(18, Math.round((d.detected / maxTrend) * 100));
                const resH = Math.max(14, Math.round((d.resolved / maxTrend) * 100));
                return (
                  <div key={d.day + idx} className="flex flex-col items-center gap-gutter-xs h-full justify-end">
                    <div className="w-full flex items-end justify-center gap-0.5 h-24">
                      <div className="w-2.5 rounded-t bg-secondary" style={{ height: `${detH}%` }} />
                      <div className="w-2.5 rounded-t bg-primary" style={{ height: `${resH}%` }} />
                    </div>
                    <span
                      className={`font-label text-label-sm ${
                        isLast ? 'font-semibold text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      {d.day}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </CitizenShell>
  );
}
