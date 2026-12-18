import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { EmptyCard, ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatShortTime } from '../utils/formatters';
import { OpsShell } from './OpsShell';

export function OpsCameraHealthPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(0);
  const [dispatchNotice, setDispatchNotice] = useState<string | null>(null);

  const {
    data: cameras,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['ops', 'cameras', search, statusFilter],
    queryFn: () =>
      api.getOpsCameras({
        q: search || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      }),
  });

  // Sort offline cameras to top for immediate visibility, matching Stitch
  const sorted = [...(cameras ?? [])].sort((a, b) => {
    if (a.status !== b.status) {
      if (a.status === 'offline') return -1;
      if (b.status === 'offline') return 1;
    }
    return a.priority_zone - b.priority_zone;
  });

  const offlineList = (cameras ?? []).filter((c) => c.status !== 'online');
  const onlineCount = (cameras ?? []).length - offlineList.length;

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const handleExportCsv = () => {
    const rows = [
      ['Camera ID', 'Name', 'Area', 'Ward', 'Uplink', '30d Uptime %', 'Status', 'Last Snapshot'],
      ...sorted.map((c) => [
        c.id,
        c.name,
        c.area,
        c.ward,
        c.uplink_type,
        String(c.uptime_30d),
        c.status,
        c.last_snapshot_at ?? '',
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wai-cims-camera-health.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <OpsShell
      searchPlaceholder="Search camera ID, area, or ward..."
      searchValue={search}
      onSearchChange={(v) => {
        setSearch(v);
        setPage(0);
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Camera health ({cameras?.length ?? 100} units)
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Uptime telemetry, last snapshot timestamps, and uplink status across Wai Municipal wards
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {(['all', 'online', 'offline'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(0);
              }}
              className={`min-h-[36px] px-gutter-md py-gutter-xs rounded-full font-label text-label-sm capitalize border ${
                statusFilter === st
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-container-lowest text-on-surface border-outline-variant'
              }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[36px] px-gutter-md py-gutter-xs rounded border border-outline-variant bg-surface-container-lowest font-label text-label-sm text-primary hover:bg-primary-container"
          >
            Export CSV
          </button>
        </div>
      </div>

      {/* Offline Camera Alert Banner */}
      {offlineList.length > 0 && (
        <section
          aria-label="Offline camera alerts"
          className="bg-error-container border border-outline-variant rounded p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
        >
          <div className="flex items-start gap-gutter-md">
            <span className="material-symbols-outlined text-[24px] text-on-error-container shrink-0 mt-0.5" aria-hidden="true">
              error
            </span>
            <div>
              <h2 className="font-title text-title-md text-on-error-container">
                {offlineList.length} cameras currently offline
              </h2>
              <p className="font-body text-body-md text-on-error-container">
                {offlineList
                  .slice(0, 3)
                  .map((c) => `${c.id} (${c.name} · ${c.uplink_type})`)
                  .join(' and ')}{' '}
                have missed 3 snapshot intervals.
              </p>
              {dispatchNotice && (
                <p className="font-label text-label-sm text-on-error-container mt-gutter-xs">
                  {dispatchNotice}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setDispatchNotice(
                `Field Engineer Prakash Shinde notified for ${offlineList.map((c) => c.id).join(', ')}.`,
              )
            }
            className="shrink-0 min-h-[40px] px-gutter-lg py-gutter-xs rounded bg-error text-on-error font-label text-label-md hover:opacity-95 transition-opacity duration-state-change"
          >
            Dispatch technician
          </button>
        </section>
      )}

      {/* 100 Camera Fleet Table */}
      {isLoading ? (
        <LoadingCard lines={6} />
      ) : isError ? (
        <ErrorCard onRetry={() => void refetch()} />
      ) : sorted.length === 0 ? (
        <EmptyCard
          icon="videocam_off"
          title="No cameras found"
          description="No cameras match the selected status or search query."
        />
      ) : (
        <section
          id="reports"
          aria-label="Camera fleet health table"
          className="bg-surface-container-lowest border border-outline-variant rounded shadow-sm overflow-hidden"
        >
          <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-on-surface">
              Showing {safePage * pageSize + 1}–{safePage * pageSize + pageItems.length} of{' '}
              {sorted.length} cameras
            </span>
            <div className="flex items-center gap-gutter-md">
              <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                {onlineCount} Online · {offlineList.length} Offline
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    disabled={safePage === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="min-h-[32px] px-gutter-sm rounded border border-outline-variant font-label text-label-sm disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums px-1">
                    {safePage + 1}/{totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="min-h-[32px] px-gutter-sm rounded border border-outline-variant font-label text-label-sm disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-container-low border-b border-outline-variant font-label text-label-sm text-on-surface-variant">
                  <th className="py-gutter-md px-gutter-lg">Camera ID</th>
                  <th className="py-gutter-md px-gutter-lg">Location</th>
                  <th className="py-gutter-md px-gutter-lg">Uplink</th>
                  <th className="py-gutter-md px-gutter-lg">30d Uptime</th>
                  <th className="py-gutter-md px-gutter-lg">Last Snapshot</th>
                  <th className="py-gutter-md px-gutter-lg">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant font-body text-body-md">
                {pageItems.map((cam) => {
                  const isOffline = cam.status !== 'online';
                  return (
                    <tr key={cam.id} className={isOffline ? 'bg-error-container/30' : ''}>
                      <td className="py-gutter-md px-gutter-lg font-mono text-mono-sm text-on-surface tabular-nums">
                        {cam.id}
                      </td>
                      <td className="py-gutter-md px-gutter-lg font-semibold text-on-surface">
                        {cam.name}
                      </td>
                      <td className="py-gutter-md px-gutter-lg">
                        {cam.uplink_type === 'ILL' ? 'Leased Line' : '5G'}
                      </td>
                      <td className="py-gutter-md px-gutter-lg font-mono text-mono-sm tabular-nums">
                        {cam.uptime_30d.toFixed(1)}%
                      </td>
                      <td className="py-gutter-md px-gutter-lg font-mono text-mono-sm tabular-nums">
                        {cam.last_snapshot_at ? formatShortTime(cam.last_snapshot_at) : '—'}
                      </td>
                      <td className="py-gutter-md px-gutter-lg">
                        <span
                          className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                            isOffline
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-success-container text-on-success-container'
                          }`}
                        >
                          {isOffline ? 'Offline' : 'Online'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </OpsShell>
  );
}
