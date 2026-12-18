import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatShortTime } from '../utils/formatters';
import { CitizenShell } from './CitizenShell';

export function HomePage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();

  const {
    data: cityStatus,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['public', 'city-status'],
    queryFn: api.getCityStatus,
  });

  const firstName = user?.name ? user.name.split(' ')[0] : 'Rahul';
  const formattedDate = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const online = cityStatus?.cameras_online ?? 98;
  const total = cityStatus?.cameras_total ?? 100;
  const alertsCount = cityStatus?.active_alerts_count ?? 4;

  return (
    <CitizenShell>
      {/* Greeting */}
      <section aria-labelledby="greeting-heading">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h1 id="greeting-heading" className="font-headline text-display-lg-mobile text-on-surface">
              {t('greetingPrefix')}, {firstName}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
              नमस्कार, {firstName === 'Rahul' ? 'राहुल' : firstName} · {formattedDate}
            </p>
          </div>
          {!user && (
            <Link
              to="/app/login"
              className="shrink-0 min-h-[36px] px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-sm text-primary inline-flex items-center hover:bg-primary-container"
            >
              {t('signIn')}
            </Link>
          )}
        </div>
      </section>

      {/* City Status Card */}
      <section aria-label="City status">
        {isLoading ? (
          <LoadingCard lines={2} />
        ) : isError ? (
          <ErrorCard onRetry={() => void refetch()} />
        ) : (
          <Link
            to="/app/health"
            className="block bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm hover:border-primary transition-colors duration-state-change"
          >
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex items-start gap-gutter-md">
                <span className="w-11 h-11 rounded-full bg-success-container text-on-success-container inline-flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    verified_user
                  </span>
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center gap-gutter-sm flex-wrap">
                    <span
                      role="status"
                      className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm"
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        check_circle
                      </span>
                      <span>
                        {online >= Math.floor(total * 0.9)
                          ? t('operatingNormally')
                          : t('partialMaintenance')}
                      </span>
                    </span>
                  </div>
                  <p className="font-title text-title-md text-on-surface">
                    Wai is operating normally · {t('camerasOnlineSummary', { online, total })}
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant">{t('tapCityHealth')}</p>
                </div>
              </div>
              <span
                className="material-symbols-outlined text-[20px] text-on-surface-variant shrink-0 mt-gutter-xs"
                aria-hidden="true"
              >
                chevron_right
              </span>
            </div>
          </Link>
        )}
      </section>

      {/* 4 Quick Action Tiles */}
      <section aria-labelledby="quick-actions-heading">
        <div className="flex items-baseline justify-between mb-gutter-md">
          <h2 id="quick-actions-heading" className="font-headline text-headline-md text-on-surface">
            {t('quickActions')}
          </h2>
          <span className="font-body text-body-md text-on-surface-variant">
            {t('quickActionsSub')}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-gutter-md items-stretch">
          <Link
            to="/app/report"
            className="h-full bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md hover:border-primary transition-colors duration-state-change"
          >
            <span className="w-11 h-11 rounded bg-primary-container text-on-primary-container inline-flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                add_a_photo
              </span>
            </span>
            <div>
              <h3 className="font-title text-title-md text-on-surface">{t('reportIssue')}</h3>
              <p className="font-body text-body-md text-on-surface-variant">{t('reportIssueSub')}</p>
            </div>
          </Link>

          <Link
            to="/app/alerts"
            className="h-full bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md hover:border-primary transition-colors duration-state-change"
          >
            <div className="flex items-start justify-between">
              <span className="w-11 h-11 rounded bg-secondary-container text-on-secondary-container inline-flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  notifications_active
                </span>
              </span>
              <span
                role="status"
                className="inline-flex items-center justify-center min-w-[24px] h-[24px] px-gutter-xs rounded-full bg-error text-on-error font-label text-label-sm"
              >
                <span className="tabular-nums">{alertsCount}</span>
              </span>
            </div>
            <div>
              <h3 className="font-title text-title-md text-on-surface">{t('cityAlerts')}</h3>
              <p className="font-body text-body-md text-on-surface-variant">{t('cityAlertsSub')}</p>
            </div>
          </Link>

          <Link
            to="/app/complaints"
            className="h-full bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md hover:border-primary transition-colors duration-state-change"
          >
            <span className="w-11 h-11 rounded bg-primary-container text-on-primary-container inline-flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                assignment_turned_in
              </span>
            </span>
            <div>
              <h3 className="font-title text-title-md text-on-surface">{t('trackComplaint')}</h3>
              <p className="font-body text-body-md text-on-surface-variant">{t('trackComplaintSub')}</p>
            </div>
          </Link>

          <Link
            to="/app/map"
            className="h-full bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md hover:border-primary transition-colors duration-state-change"
          >
            <span className="w-11 h-11 rounded bg-primary-container text-on-primary-container inline-flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                map
              </span>
            </span>
            <div>
              <h3 className="font-title text-title-md text-on-surface">{t('liveCityMap')}</h3>
              <p className="font-body text-body-md text-on-surface-variant">{t('liveCityMapSub')}</p>
            </div>
          </Link>
        </div>
      </section>

      {/* Recent updates from Wai Municipal Office */}
      <section aria-labelledby="updates-heading">
        <div className="flex items-baseline justify-between mb-gutter-md">
          <h2 id="updates-heading" className="font-headline text-headline-md text-on-surface">
            {t('recentUpdates')}
          </h2>
        </div>

        <div className="flex flex-col gap-gutter-md">
          {(cityStatus?.updates ?? []).map((u) => {
            const deptTone =
              u.department === 'Traffic & Safety'
                ? 'bg-warning-container text-on-warning-container'
                : u.department === 'Sanitation'
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-success-container text-on-success-container';
            const iconColor = u.icon === 'traffic' ? 'text-secondary' : 'text-primary';

            return (
              <article
                key={u.id}
                className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-sm"
              >
                <header className="flex items-start justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className={`material-symbols-outlined text-[20px] ${iconColor}`} aria-hidden="true">
                      {u.icon || 'campaign'}
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">
                      {lang === 'mr' && u.title_mr ? u.title_mr : u.title}
                    </h3>
                  </div>
                  <span className="font-label text-label-sm text-on-surface-variant shrink-0 tabular-nums">
                    {formatShortTime(u.created_at)}
                  </span>
                </header>
                <p className="font-body text-body-md text-on-surface-variant">
                  {lang === 'mr' && u.message_mr ? u.message_mr : u.message}
                </p>
                {u.department && (
                  <div className="flex items-center gap-gutter-sm pt-gutter-xs">
                    <span
                      className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${deptTone}`}
                    >
                      {u.department}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </CitizenShell>
  );
}
