import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { PublicMapZone } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import { ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatShortTime } from '../utils/formatters';
import { CitizenShell } from './CitizenShell';

const FEATURED_PIN_IDS = ['CAM-WAI-04', 'CAM-WAI-01', 'CAM-WAI-09'];

export function LiveMapPage() {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState<string>('CAM-WAI-04');

  const {
    data: zones,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['public', 'map'],
    queryFn: api.getPublicMap,
  });

  useEffect(() => {
    if (zones && zones.length > 0 && !zones.some((z) => z.id === selectedId)) {
      setSelectedId(zones[0].id);
    }
  }, [zones, selectedId]);

  const featuredPins = (zones ?? []).filter((z) => FEATURED_PIN_IDS.includes(z.id));
  const secondaryPins = (zones ?? []).filter((z) => !FEATURED_PIN_IDS.includes(z.id)).slice(0, 12);
  const selectedZone: PublicMapZone | undefined =
    zones?.find((z) => z.id === selectedId) ?? featuredPins[0] ?? zones?.[0];

  const isOffline = selectedZone?.status !== 'online';

  return (
    <CitizenShell mainClassName="flex-1 flex flex-col">
      {/* Light Map Canvas */}
      <section
        aria-label="Interactive map of Wai"
        className="relative h-[340px] border-b border-outline-variant overflow-hidden bg-surface-container-low"
      >
        <img
          src="/images/wai-map.png"
          alt="Light-colored civic map of Wai showing Krishna River and town wards"
          className="w-full h-full object-cover"
        />

        {/* Map Legend */}
        <div className="absolute top-gutter-md left-gutter-md bg-surface-container-lowest border border-outline-variant rounded px-gutter-md py-gutter-xs shadow-sm flex items-center gap-gutter-md">
          <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-on-surface">
            <span className="w-2.5 h-2.5 rounded-full bg-primary" aria-hidden="true" /> Camera Zone
          </span>
          <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-on-surface">
            <span className="w-2.5 h-2.5 rounded-full bg-error" aria-hidden="true" /> Active Event
          </span>
        </div>

        {/* Subtle zone dots for broader coverage */}
        {secondaryPins.map((zone) => (
          <button
            key={zone.id}
            type="button"
            title={`${zone.name} (${zone.ward})`}
            onClick={() => setSelectedId(zone.id)}
            style={{ left: `${zone.map_x}%`, top: `${zone.map_y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border border-surface-container-lowest shadow-sm transition-transform duration-state-change hover:scale-125 ${
              zone.has_active_alert
                ? 'bg-error'
                : zone.status === 'online'
                  ? 'bg-primary/80'
                  : 'bg-secondary'
            }`}
            aria-label={`Inspect ${zone.name}`}
          />
        ))}

        {/* Featured Labeled Pins matching Stitch */}
        {featuredPins.map((zone) => {
          const isWarningOffline = zone.status !== 'online';
          const isAlert = zone.has_active_alert && !isWarningOffline;
          const shortLabel =
            zone.id === 'CAM-WAI-04'
              ? 'Krishna Ghat'
              : zone.id === 'CAM-WAI-01'
                ? 'Main Bazaar'
                : 'Dhom Road';

          return (
            <button
              key={zone.id}
              type="button"
              onClick={() => setSelectedId(zone.id)}
              style={{ left: `${zone.map_x}%`, top: `${zone.map_y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-gutter-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span
                className={`w-10 h-10 rounded-full border-2 border-surface-container-lowest shadow-sm inline-flex items-center justify-center ${
                  isAlert
                    ? 'bg-error text-on-error'
                    : isWarningOffline
                      ? 'bg-secondary text-on-secondary'
                      : 'bg-primary text-on-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {isAlert ? 'warning' : isWarningOffline ? 'videocam_off' : 'videocam'}
                </span>
              </span>
              <span className="px-gutter-sm py-0.5 rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-sm text-on-surface shadow-sm whitespace-nowrap">
                {shortLabel}
              </span>
            </button>
          );
        })}
      </section>

      {/* Bottom Sheet Area Details */}
      <section
        aria-label="Selected zone details"
        className="flex-1 bg-surface-container-lowest rounded-t-lg -mt-3 relative z-10 px-page-margin pt-gutter-md pb-gutter-xl border-t border-outline-variant flex flex-col gap-gutter-lg"
      >
        <div className="w-10 h-1 rounded-full bg-outline-variant mx-auto" aria-hidden="true" />

        {isLoading ? (
          <LoadingCard lines={3} />
        ) : isError || !selectedZone ? (
          <ErrorCard onRetry={() => void refetch()} />
        ) : (
          <>
            <div className="flex items-start justify-between gap-gutter-md">
              <div>
                <h1 className="font-headline text-headline-md text-on-surface">
                  {selectedZone.name} ({selectedZone.ward})
                </h1>
                <p className="font-body text-body-md text-on-surface-variant">
                  Tap any pin on the map to inspect zone status
                </p>
              </div>
              <span
                role="status"
                className={`shrink-0 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                  isOffline
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-success-container text-on-success-container'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${isOffline ? 'bg-warning' : 'bg-success'}`}
                  aria-hidden="true"
                />
                <span>{isOffline ? 'Offline (Maintenance)' : 'Online'}</span>
              </span>
            </div>

            <div className="bg-surface-container-low border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-md">
                <span className="font-label text-label-md text-on-surface-variant">
                  {t('lastSnapshot')}
                </span>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                  {selectedZone.last_snapshot_at
                    ? formatShortTime(selectedZone.last_snapshot_at)
                    : 'Recent'}
                </span>
              </div>
              <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  {t('recentPublicEvent')}
                </span>
                <p className="font-body text-body-md text-on-surface">
                  {selectedZone.recent_event_summary || 'Routine monitoring — no active civic advisories.'}
                </p>
              </div>
            </div>

            {/* Privacy Assurance Note */}
            <div className="flex items-start gap-gutter-sm p-gutter-md rounded bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
                privacy_tip
              </span>
              <p className="font-body text-body-md">{t('privacyMapNote')}</p>
            </div>

            <Link
              to={
                selectedZone.recent_event_id
                  ? `/app/alerts/${selectedZone.recent_event_id}`
                  : '/app/alerts'
              }
              className="w-full inline-flex items-center justify-center min-h-[48px] px-gutter-xl py-gutter-md rounded bg-surface-container-lowest text-primary border border-outline-variant font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change"
            >
              {t('viewZoneAlert')}
            </Link>
          </>
        )}
      </section>
    </CitizenShell>
  );
}
