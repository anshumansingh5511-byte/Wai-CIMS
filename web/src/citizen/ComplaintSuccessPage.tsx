import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Complaint } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { CitizenShell } from './CitizenShell';

export function ComplaintSuccessPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { t } = useI18n();

  const stateComplaint = (location.state as { complaint?: Complaint } | null)?.complaint;

  const { data: fetched } = useQuery({
    queryKey: ['complaints', 'detail', id],
    queryFn: () => api.getComplaint(id),
    enabled: Boolean(id) && !stateComplaint,
  });

  const complaint = stateComplaint ?? fetched;
  const firstName = user?.name ? user.name.split(' ')[0] : 'Rahul';

  const header = (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30 px-page-margin py-gutter-md flex items-center gap-gutter-md">
      <Link
        to="/app"
        aria-label="Back to home"
        className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change"
      >
        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
          close
        </span>
      </Link>
      <h1 className="font-headline text-title-md text-on-surface">{t('complaintSubmitted')}</h1>
    </header>
  );

  return (
    <CitizenShell
      header={header}
      mainClassName="flex-1 px-page-margin pt-gutter-xl flex flex-col justify-between gap-section"
    >
      <div className="flex flex-col gap-gutter-xl">
        {/* Success Confirmation Card */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-xl shadow-sm flex flex-col items-center text-center gap-gutter-md">
          <span className="w-16 h-16 rounded-full bg-success-container text-on-success-container inline-flex items-center justify-center">
            <span
              className="material-symbols-outlined text-[36px] material-symbols-filled"
              aria-hidden="true"
            >
              check_circle
            </span>
          </span>
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-on-surface">
              {t('thankYouRegistered', { name: firstName })}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              तुमची तक्रार नोंदवली गेली आहे. Wai Municipal Office has received your report.
            </p>
          </div>

          <div className="w-full p-gutter-lg rounded bg-surface-container-low border border-outline-variant flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              {t('complaintId')}
            </span>
            <span className="font-mono text-headline-md text-primary tabular-nums">
              {complaint?.id ?? id}
            </span>
          </div>
        </section>

        {/* Summary Details */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h3 className="font-title text-title-md text-on-surface">{t('summary')}</h3>
          <dl className="flex flex-col gap-gutter-sm">
            <div className="flex justify-between gap-gutter-md">
              <dt className="font-body text-body-md text-on-surface-variant">{t('category')}</dt>
              <dd className="font-label text-label-md text-on-surface">
                {complaint?.category ?? 'Water'}
              </dd>
            </div>
            <div className="flex justify-between gap-gutter-md">
              <dt className="font-body text-body-md text-on-surface-variant">{t('location')}</dt>
              <dd className="font-label text-label-md text-on-surface text-right">
                {complaint?.location_text ?? 'Main Bazaar Road, Wai'}
              </dd>
            </div>
            <div className="flex justify-between gap-gutter-md">
              <dt className="font-body text-body-md text-on-surface-variant">
                {t('assignedOffice')}
              </dt>
              <dd className="font-label text-label-md text-on-surface text-right">
                {complaint?.assigned_desk ?? 'Ward 2 Water Desk'}
              </dd>
            </div>
            <div className="flex justify-between gap-gutter-md">
              <dt className="font-body text-body-md text-on-surface-variant">
                {t('expectedFirstUpdate')}
              </dt>
              <dd className="font-label text-label-md text-primary text-right">
                {t('within2Hours')}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-gutter-md">
        <Link
          to="/app/complaints"
          className="w-full inline-flex items-center justify-center min-h-[48px] px-gutter-xl py-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change"
        >
          {t('trackMyComplaint')}
        </Link>
        <Link
          to="/app"
          className="w-full inline-flex items-center justify-center min-h-[48px] px-gutter-xl py-gutter-md rounded bg-surface-container-lowest text-primary border border-outline-variant font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
        >
          {t('backToHome')}
        </Link>
      </div>
    </CitizenShell>
  );
}
