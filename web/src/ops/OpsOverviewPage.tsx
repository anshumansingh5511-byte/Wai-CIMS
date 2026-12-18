import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatEventStatusLabel, formatShortTime } from '../utils/formatters';
import { OpsShell } from './OpsShell';

export function OpsOverviewPage() {
  const {
    data: stats,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['ops', 'stats'],
    queryFn: api.getOpsStats,
  });

  const formattedDate = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const maxHourly = Math.max(
    1,
    ...(stats?.hourly_events.flatMap((b) => [b.detected, b.confirmed]) ?? [1]),
  );

  return (
    <OpsShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Command overview</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Wai Municipal CCTV Network &amp; CIMS AI Monitoring · {formattedDate}
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <Link
            to="/ops/cameras"
            className="inline-flex items-center gap-gutter-xs min-h-[40px] px-gutter-lg py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              grid_view
            </span>
            <span>Open 3×3 Live Wall</span>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg">
          <LoadingCard lines={2} />
          <LoadingCard lines={2} />
          <LoadingCard lines={2} />
          <LoadingCard lines={2} />
        </div>
      ) : isError || !stats ? (
        <ErrorCard onRetry={() => void refetch()} />
      ) : (
        <>
          {/* 4 KPI Cards */}
          <section
            aria-label="Key metrics"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-lg items-stretch"
          >
            <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface-variant">
                  Cameras online
                </span>
                <span className="w-8 h-8 rounded bg-success-container text-on-success-container inline-flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    videocam
                  </span>
                </span>
              </div>
              <div>
                <p className="font-headline text-display-lg-mobile text-primary tabular-nums">
                  {stats.cameras_online} / {stats.cameras_total}
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {stats.offline_summary}
                </p>
              </div>
            </article>

            <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface-variant">
                  Abnormalities today
                </span>
                <span className="w-8 h-8 rounded bg-secondary-container text-on-secondary-container inline-flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    smart_toy
                  </span>
                </span>
              </div>
              <div>
                <p className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                  {stats.abnormalities_today}
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {stats.resolved_today} resolved · {stats.avg_confidence_percent}% avg confidence
                </p>
              </div>
            </article>

            <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface-variant">
                  Pending review
                </span>
                <span className="w-8 h-8 rounded bg-error-container text-on-error-container inline-flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    pending_actions
                  </span>
                </span>
              </div>
              <div>
                <p className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                  {stats.pending_review_count}
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {stats.pending_critical_count} critical · {stats.pending_warning_count} warning
                  priority
                </p>
              </div>
            </article>

            <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface-variant">
                  Citizen reports open
                </span>
                <span className="w-8 h-8 rounded bg-primary-container text-on-primary-container inline-flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    assignment
                  </span>
                </span>
              </div>
              <div>
                <p className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                  {stats.open_complaints_count}
                </p>
                <p className="font-body text-body-md text-on-surface-variant">
                  {stats.avg_response_minutes}m avg first response time
                </p>
              </div>
            </article>
          </section>

          {/* Middle Row: Events Over Time Chart + Wai Map */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
            <div className="xl:col-span-7 bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Events over time (Today)
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Hourly AI-detected abnormalities vs. operator-confirmed events
                  </p>
                </div>
                <div className="flex items-center gap-gutter-md font-label text-label-sm text-on-surface-variant">
                  <span className="inline-flex items-center gap-gutter-xs">
                    <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                    AI Detected
                  </span>
                  <span className="inline-flex items-center gap-gutter-xs">
                    <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                    Confirmed
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-8 gap-gutter-sm items-end h-52 pt-gutter-md border-b border-outline-variant pb-gutter-sm">
                {stats.hourly_events.map((b) => {
                  const detH = Math.max(15, Math.round((b.detected / maxHourly) * 100));
                  const confH = Math.max(10, Math.round((b.confirmed / maxHourly) * 100));
                  const isNow = b.label === 'Now';
                  return (
                    <div
                      key={b.label}
                      className="flex flex-col items-center gap-gutter-xs h-full justify-end"
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-40">
                        <div className="w-3 rounded-t bg-secondary" style={{ height: `${detH}%` }} />
                        <div className="w-3 rounded-t bg-primary" style={{ height: `${confH}%` }} />
                      </div>
                      <span
                        className={`font-mono text-mono-sm ${
                          isNow ? 'text-primary font-semibold' : 'text-on-surface-variant'
                        }`}
                      >
                        {b.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="xl:col-span-5 bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-on-surface">Wai camera zones</h2>
                <Link to="/ops/health" className="font-label text-label-md text-primary hover:underline">
                  View all {stats.cameras_total}
                </Link>
              </div>
              <div className="relative h-56 rounded overflow-hidden border border-outline-variant">
                <img
                  src="/images/wai-map.png"
                  alt="Wai Municipal CCTV zone map"
                  className="w-full h-full object-cover"
                />
                <span
                  className="absolute left-[38%] top-[52%] -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-error text-on-error border-2 border-surface-container-lowest inline-flex items-center justify-center shadow-sm"
                  title="Krishna Ghat — Critical alert"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    warning
                  </span>
                </span>
                <span
                  className="absolute left-[64%] top-[34%] -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-primary text-on-primary border-2 border-surface-container-lowest inline-flex items-center justify-center shadow-sm"
                  title="Main Bazaar Road — Online"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    videocam
                  </span>
                </span>
                <span
                  className="absolute left-[22%] top-[28%] -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-secondary text-on-secondary border-2 border-surface-container-lowest inline-flex items-center justify-center shadow-sm"
                  title="Dhom Road — Offline"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    videocam_off
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm font-label text-label-sm text-on-surface-variant">
                <span className="inline-flex items-center gap-gutter-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                  {stats.cameras_online} Online
                </span>
                <span className="inline-flex items-center gap-gutter-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                  {stats.cameras_total - stats.cameras_online} Offline
                </span>
                <span className="inline-flex items-center gap-gutter-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-error" />
                  {stats.pending_critical_count} Active Critical
                </span>
              </div>
            </div>
          </section>

          {/* Recent Events Table */}
          <section
            aria-labelledby="recent-events-heading"
            className="bg-surface-container-lowest border border-outline-variant rounded shadow-sm overflow-hidden"
          >
            <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between">
              <h2 id="recent-events-heading" className="font-headline text-headline-md text-on-surface">
                Recent abnormality &amp; civic events
              </h2>
              <Link to="/ops/events" className="font-label text-label-md text-primary hover:underline">
                Review queue
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant font-label text-label-sm text-on-surface-variant">
                    <th className="py-gutter-md px-gutter-lg">Event ID</th>
                    <th className="py-gutter-md px-gutter-lg">Detected Issue</th>
                    <th className="py-gutter-md px-gutter-lg">Camera &amp; Zone</th>
                    <th className="py-gutter-md px-gutter-lg">Confidence</th>
                    <th className="py-gutter-md px-gutter-lg">Status</th>
                    <th className="py-gutter-md px-gutter-lg text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant font-body text-body-md">
                  {stats.recent_events.slice(0, 5).map((evt) => {
                    const pillCls =
                      evt.status === 'resolved'
                        ? 'bg-success-container text-on-success-container'
                        : evt.status === 'detected' && evt.severity === 'critical'
                          ? 'bg-error-container text-on-error-container'
                          : evt.status === 'action_taken'
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-warning-container text-on-warning-container';

                    return (
                      <tr key={evt.id} className="hover:bg-surface-container-low">
                        <td className="py-gutter-md px-gutter-lg font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {evt.id}
                        </td>
                        <td className="py-gutter-md px-gutter-lg font-semibold text-on-surface">
                          {evt.title}
                        </td>
                        <td className="py-gutter-md px-gutter-lg text-on-surface-variant">
                          {evt.camera_id} · {evt.area.split(',')[0]}
                        </td>
                        <td className="py-gutter-md px-gutter-lg font-mono text-mono-sm tabular-nums">
                          {Math.round(evt.confidence * 100)}%
                        </td>
                        <td className="py-gutter-md px-gutter-lg">
                          <span
                            className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${pillCls}`}
                          >
                            {evt.status === 'detected' && evt.severity === 'critical'
                              ? 'Critical · Pending'
                              : formatEventStatusLabel(evt.status, evt.published_to_citizens)}
                          </span>
                        </td>
                        <td className="py-gutter-md px-gutter-lg text-right font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {formatShortTime(evt.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </OpsShell>
  );
}
