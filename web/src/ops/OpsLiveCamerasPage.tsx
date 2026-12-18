import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { OpsCamera } from '../api/types';
import { HlsVideoPlayer } from '../components/HlsVideoPlayer';
import { EmptyCard, ErrorCard, LoadingCard } from '../components/StatusViews';
import { OpsShell } from './OpsShell';

export function OpsLiveCamerasPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [fullscreenCam, setFullscreenCam] = useState<OpsCamera | null>(null);

  const {
    data: cameras,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['ops', 'cameras', search],
    queryFn: () => api.getOpsCameras({ q: search || undefined }),
  });

  const onlineList = (cameras ?? []).filter((c) => c.status === 'online');
  const onlineCount = onlineList.length;
  const pageSize = 9;
  const totalPages = Math.max(1, Math.ceil(onlineList.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visible = onlineList.slice(safePage * pageSize, safePage * pageSize + pageSize);

  return (
    <OpsShell
      searchPlaceholder="Search camera ID or street..."
      searchValue={search}
      onSearchChange={(v) => {
        setSearch(v);
        setPage(0);
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Live cameras (3×3 Wall)</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Showing Priority Zone {safePage * 9 + 1}–{safePage * 9 + visible.length} of {onlineCount}{' '}
            online municipal cameras
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm">
            <span className="w-2 h-2 rounded-full bg-success" /> {onlineCount} Online
          </span>
          {totalPages > 1 && (
            <div className="inline-flex items-center gap-gutter-xs">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="min-h-[36px] px-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-sm disabled:opacity-40"
              >
                Prev 9
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                className="min-h-[36px] px-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-sm disabled:opacity-40"
              >
                Next 9
              </button>
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-lg">
          {Array.from({ length: 6 }).map((_, idx) => (
            <LoadingCard key={idx} lines={2} />
          ))}
        </div>
      ) : isError ? (
        <ErrorCard onRetry={() => void refetch()} />
      ) : visible.length === 0 ? (
        <EmptyCard
          icon="videocam_off"
          title="No matching live cameras"
          description="Try clearing the search query to view online municipal CCTV feeds."
        />
      ) : (
        <section
          aria-label="Live camera feeds"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-lg"
        >
          {visible.map((cam) => {
            const isILL = cam.uplink_type === 'ILL';
            return (
              <article
                key={cam.id}
                className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden shadow-sm flex flex-col"
              >
                <div className="relative bg-surface-container-low">
                  <HlsVideoPlayer
                    streamUrl={cam.stream_url}
                    fallbackImg={cam.snapshot_preview_url}
                    alt={`${cam.id} ${cam.name}`}
                    className="w-full h-44 object-cover"
                    isOffline={cam.status !== 'online'}
                  />
                  <span className="absolute top-gutter-sm left-gutter-sm px-gutter-sm py-0.5 rounded-full bg-surface-container-lowest text-on-surface border border-outline-variant font-mono text-mono-sm">
                    {cam.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFullscreenCam(cam)}
                    aria-label={`Full screen ${cam.id}`}
                    className="absolute top-gutter-sm right-gutter-sm w-8 h-8 rounded bg-surface-container-lowest text-on-surface border border-outline-variant inline-flex items-center justify-center hover:bg-primary-container"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      fullscreen
                    </span>
                  </button>
                </div>
                <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
                  <div>
                    <h2 className="font-title text-title-md text-on-surface">{cam.name}</h2>
                    <p className="font-body text-body-md text-on-surface-variant">{cam.area}</p>
                  </div>
                  <span
                    className={`shrink-0 px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                      isILL
                        ? 'bg-primary-container text-on-primary-container'
                        : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {isILL ? 'Leased Line' : '5G'}
                  </span>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Fullscreen Camera Modal */}
      {fullscreenCam && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-cam-title"
          className="fixed inset-0 z-50 bg-background/95 p-gutter-lg lg:p-gutter-xl flex flex-col items-center justify-center"
        >
          <div className="w-full max-w-4xl bg-surface-container-lowest border border-outline-variant rounded shadow-sm overflow-hidden flex flex-col">
            <header className="px-gutter-lg py-gutter-md border-b border-outline-variant flex items-center justify-between">
              <div className="flex items-center gap-gutter-md">
                <h2 id="modal-cam-title" className="font-headline text-title-md text-on-surface">
                  {fullscreenCam.id} · {fullscreenCam.name}
                </h2>
                <span
                  className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                    fullscreenCam.uplink_type === 'ILL'
                      ? 'bg-primary-container text-on-primary-container'
                      : 'bg-secondary-container text-on-secondary-container'
                  }`}
                >
                  {fullscreenCam.uplink_type === 'ILL' ? 'Leased Line' : '5G'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFullscreenCam(null)}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close_fullscreen
                </span>
                Exit full screen
              </button>
            </header>
            <HlsVideoPlayer
              streamUrl={fullscreenCam.stream_url}
              fallbackImg={fullscreenCam.snapshot_preview_url}
              alt={`Full screen ${fullscreenCam.id}`}
              className="w-full max-h-[70vh] object-cover"
              isOffline={fullscreenCam.status !== 'online'}
            />
          </div>
        </div>
      )}
    </OpsShell>
  );
}
