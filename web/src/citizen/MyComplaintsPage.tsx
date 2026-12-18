import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useI18n } from '../i18n/I18nContext';
import { EmptyCard, ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatComplaintStatusLabel, formatShortTime } from '../utils/formatters';
import { CitizenShell } from './CitizenShell';

export function MyComplaintsPage() {
  const { t } = useI18n();

  const {
    data: complaints,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['complaints', 'mine'],
    queryFn: api.getMyComplaints,
  });

  const total = complaints?.length ?? 0;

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
            {t('myComplaints')}
          </h1>
          <p className="font-label text-label-sm text-on-surface-variant">
            माझ्या तक्रारी · {total} total
          </p>
        </div>
      </div>
      <Link
        to="/app/report"
        className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm hover:opacity-90 transition-opacity duration-state-change"
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          add
        </span>
        New
      </Link>
    </header>
  );

  return (
    <CitizenShell
      header={header}
      mainClassName="flex-1 px-page-margin pt-gutter-xl flex flex-col gap-gutter-lg"
    >
      {isLoading ? (
        <>
          <LoadingCard lines={3} />
          <LoadingCard lines={3} />
        </>
      ) : isError ? (
        <ErrorCard onRetry={() => void refetch()} />
      ) : !complaints || complaints.length === 0 ? (
        <EmptyCard
          icon="assignment"
          title={t('noComplaintsTitle')}
          description={t('noComplaintsBody')}
        />
      ) : (
        complaints.map((cmp) => {
          const badge =
            cmp.status === 'resolved'
              ? {
                  cls: 'bg-success-container text-on-success-container',
                  icon: 'check_circle',
                }
              : cmp.status === 'action_taken'
                ? {
                    cls: 'bg-warning-container text-on-warning-container',
                    icon: 'engineering',
                  }
                : {
                    cls: 'bg-secondary-container text-on-secondary-container',
                    icon: 'schedule',
                  };

          return (
            <article
              key={cmp.id}
              className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
            >
              <header className="flex items-start justify-between gap-gutter-sm">
                <div>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {cmp.id}
                  </span>
                  <h2 className="font-title text-title-md text-on-surface mt-gutter-xs">
                    {cmp.title}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {cmp.location_text.split(',')[0]} · {formatShortTime(cmp.created_at)}
                  </p>
                </div>
                <span
                  role="status"
                  className={`shrink-0 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${badge.cls}`}
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    {badge.icon}
                  </span>
                  <span>{formatComplaintStatusLabel(cmp.status)}</span>
                </span>
              </header>

              {cmp.photo_url && (
                <img
                  src={cmp.photo_url}
                  alt={cmp.title}
                  className="w-full h-36 object-cover rounded-sm border border-outline-variant"
                />
              )}

              <ol className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
                {(cmp.timeline ?? []).map((step, idx) => (
                  <li key={idx} className="flex items-start gap-gutter-sm">
                    <span className="w-5 h-5 rounded-full bg-success text-on-success inline-flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                        check
                      </span>
                    </span>
                    <div className="flex-1">
                      <p className="font-label text-label-md text-on-surface">
                        {step.title} ·{' '}
                        <span className="tabular-nums text-on-surface-variant">
                          {formatShortTime(step.timestamp)}
                        </span>
                      </p>
                      {step.note && (
                        <p className="font-body text-body-md text-on-surface-variant">{step.note}</p>
                      )}
                    </div>
                  </li>
                ))}

                {cmp.status !== 'resolved' && (
                  <li className="flex items-start gap-gutter-sm">
                    <span className="w-5 h-5 rounded-full bg-surface-container border border-outline inline-flex items-center justify-center shrink-0 mt-0.5">
                      <span className="w-2 h-2 rounded-full bg-outline" aria-hidden="true" />
                    </span>
                    <div className="flex-1">
                      <p className="font-label text-label-md text-on-surface-variant">
                        Resolution confirmation pending
                      </p>
                    </div>
                  </li>
                )}
              </ol>
            </article>
          );
        })
      )}
    </CitizenShell>
  );
}
