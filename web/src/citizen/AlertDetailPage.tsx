import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useI18n } from '../i18n/I18nContext';
import { ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatShortTime } from '../utils/formatters';
import { CitizenShell } from './CitizenShell';

export function AlertDetailPage() {
  const { id = '' } = useParams();
  const { t, lang } = useI18n();

  const {
    data: alert,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['public', 'alerts', 'detail', id],
    queryFn: () => api.getPublicAlert(id),
    enabled: Boolean(id),
  });

  const header = (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30 px-page-margin py-gutter-md flex items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-md">
        <Link
          to="/app/alerts"
          aria-label="Back to alerts"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            arrow_back
          </span>
        </Link>
        <div>
          <h1 className="font-headline text-title-md text-on-surface leading-tight">{t('alertDetails')}</h1>
          <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {alert ? `${alert.camera_code} · ${formatShortTime(alert.created_at)}` : 'Loading...'}
          </p>
        </div>
      </div>
      {alert && (
        <span
          role="status"
          className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
            alert.status === 'resolved'
              ? 'bg-success-container text-on-success-container'
              : alert.severity === 'critical'
                ? 'bg-error-container text-on-error-container'
                : 'bg-warning-container text-on-warning-container'
          }`}
        >
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            {alert.status === 'resolved' ? 'check_circle' : 'error'}
          </span>
          <span>
            {alert.status === 'resolved'
              ? t('resolved')
              : alert.severity === 'critical'
                ? 'Critical'
                : 'Warning'}
          </span>
        </span>
      )}
    </header>
  );

  return (
    <CitizenShell
      header={header}
      mainClassName="flex-1 px-page-margin pt-gutter-lg flex flex-col gap-section"
    >
      {isLoading ? (
        <LoadingCard lines={5} />
      ) : isError || !alert ? (
        <ErrorCard message="Alert not found or not published to citizens." onRetry={() => void refetch()} />
      ) : (
        <>
          {/* Snapshot Image with Highlighted Detection Box */}
          <section aria-label="Monitoring snapshot">
            <div className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden shadow-sm">
              <div className="relative">
                <img src={alert.snapshot_url} alt={alert.title} className="w-full h-56 object-cover" />
                <div
                  className="absolute border-2 border-secondary rounded-sm pointer-events-none"
                  style={{
                    left: `${alert.bounding_box?.x ?? 22}%`,
                    top: `${alert.bounding_box?.y ?? 44}%`,
                    width: `${alert.bounding_box?.w ?? 48}%`,
                    height: `${alert.bounding_box?.h ?? 40}%`,
                  }}
                >
                  <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs bg-secondary text-on-secondary font-label text-label-sm rounded-sm -mt-7">
                    {alert.bounding_box?.label || 'Detected abnormality'}
                  </span>
                </div>
              </div>
              <div className="p-gutter-lg flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-headline-md text-on-surface">
                  {lang === 'mr' && alert.title_mr ? alert.title_mr : alert.title}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    location_on
                  </span>
                  {alert.area}
                </p>
                <div className="flex flex-wrap gap-gutter-sm pt-gutter-xs">
                  <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-surface-container-low text-on-surface font-label text-label-sm">
                    <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
                      smart_toy
                    </span>
                    {t('detectedByAi')}
                  </span>
                  {alert.verified_by_operator && (
                    <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        verified
                      </span>
                      {t('verifiedByOperator')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Event Timeline */}
          <section aria-labelledby="timeline-heading">
            <h2 id="timeline-heading" className="font-headline text-headline-md text-on-surface mb-gutter-md">
              {t('eventTimeline')}
            </h2>
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm">
              <ol className="flex flex-col gap-gutter-lg">
                {(alert.timeline ?? []).map((step, idx) => {
                  const isAction = step.step === 'action';
                  return (
                    <li key={idx} className="flex items-start gap-gutter-md">
                      <span
                        className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 ${
                          isAction
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-primary-container text-on-primary-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {step.icon || 'photo_camera'}
                        </span>
                      </span>
                      <div className="flex-1">
                        <div className="flex items-baseline justify-between gap-gutter-sm">
                          <p className="font-title text-title-md text-on-surface">{step.title}</p>
                          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                            {formatShortTime(step.timestamp)}
                          </span>
                        </div>
                        {step.description && (
                          <p className="font-body text-body-md text-on-surface-variant">{step.description}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>

          {/* Location Mini-Map */}
          <section aria-labelledby="location-heading">
            <h2 id="location-heading" className="font-headline text-headline-md text-on-surface mb-gutter-md">
              {t('location')}
            </h2>
            <div className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden shadow-sm">
              <div className="relative h-36">
                <img
                  src="/images/wai-map.png"
                  alt={`Mini map showing ${alert.area}`}
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                  style={{ left: `${alert.map_x}%`, top: `${alert.map_y}%` }}
                >
                  <span className="w-8 h-8 rounded-full bg-error text-on-error inline-flex items-center justify-center shadow-sm border-2 border-surface-container-lowest">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      location_on
                    </span>
                  </span>
                </div>
              </div>
              <div className="p-gutter-md flex items-center justify-between gap-gutter-md">
                <span className="font-body text-body-md text-on-surface">{alert.area}</span>
                <Link to="/app/map" className="font-label text-label-md text-primary hover:underline">
                  {t('openFullMap')}
                </Link>
              </div>
            </div>
          </section>

          {/* Primary Action */}
          <section className="pt-gutter-xs">
            <Link
              to={`/app/report?category=${encodeURIComponent(alert.category)}`}
              className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-xl py-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                add_circle
              </span>
              <span>{t('reportRelatedIssue')}</span>
            </Link>
          </section>
        </>
      )}
    </CitizenShell>
  );
}
