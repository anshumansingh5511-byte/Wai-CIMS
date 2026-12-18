import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../api/client';
import type { OpsEvent } from '../api/types';
import { EmptyCard, ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatEventStatusLabel, formatShortTime } from '../utils/formatters';
import { OpsShell } from './OpsShell';

const TEAM_OPTIONS = [
  'Drainage Maintenance Crew',
  'Sanitation Supervisor',
  'Traffic Control',
  'Electrical & Roads Team',
  'Public Safety Desk',
];

export function OpsAiEventsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [assignTeam, setAssignTeam] = useState<string>(TEAM_OPTIONS[0]);
  const [showAssignRow, setShowAssignRow] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const {
    data: events,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['ops', 'events', search],
    queryFn: () => api.getOpsEvents({ q: search || undefined }),
  });

  useEffect(() => {
    if (events && events.length > 0 && !events.some((e) => e.id === selectedId)) {
      setSelectedId(events[0].id);
    }
  }, [events, selectedId]);

  const selected: OpsEvent | undefined =
    events?.find((e) => e.id === selectedId) ?? events?.[0];

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['ops', 'events'] });
    void queryClient.invalidateQueries({ queryKey: ['ops', 'stats'] });
    void queryClient.invalidateQueries({ queryKey: ['public', 'alerts'] });
    void queryClient.invalidateQueries({ queryKey: ['public', 'city-status'] });
  };

  const confirmMutation = useMutation({
    mutationFn: (id: string) => api.confirmOpsEvent(id),
    onSuccess: () => {
      setFeedback('Event confirmed.');
      invalidateAll();
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Action failed'),
  });

  const dismissMutation = useMutation({
    mutationFn: (id: string) => api.dismissOpsEvent(id),
    onSuccess: () => {
      setFeedback('Event dismissed.');
      invalidateAll();
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Action failed'),
  });

  const assignMutation = useMutation({
    mutationFn: ({ id, team }: { id: string; team: string }) => api.assignOpsEvent(id, team),
    onSuccess: () => {
      setShowAssignRow(false);
      setFeedback('Field team assigned.');
      invalidateAll();
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Action failed'),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => api.publishOpsEvent(id),
    onSuccess: () => {
      setFeedback('Published to Wai CIMS citizen app.');
      invalidateAll();
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Action failed'),
  });

  return (
    <OpsShell
      searchPlaceholder="Search event ID, camera, or area..."
      searchValue={search}
      onSearchChange={setSearch}
    >
      <div>
        <h1 className="font-headline text-headline-lg text-on-surface">AI abnormality events</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Select a detection to verify snapshot, assign a field team, or publish to the Wai CIMS
          citizen app
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className="px-gutter-lg py-gutter-sm rounded bg-success-container text-on-success-container border border-outline-variant font-label text-label-md flex items-center justify-between"
        >
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-label text-label-sm underline">
            Dismiss
          </button>
        </div>
      )}

      {isLoading ? (
        <LoadingCard lines={6} />
      ) : isError ? (
        <ErrorCard onRetry={() => void refetch()} />
      ) : !events || events.length === 0 ? (
        <EmptyCard
          icon="smart_toy"
          title="No AI detections match"
          description="No abnormality events match the current filter."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-xl items-start">
          {/* Table (7 cols) */}
          <section
            aria-label="Abnormality detection queue"
            className="xl:col-span-7 bg-surface-container-lowest border border-outline-variant rounded shadow-sm overflow-hidden"
          >
            <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-surface-container-low border-b border-outline-variant font-label text-label-sm text-on-surface-variant">
                    <th className="py-gutter-md px-gutter-lg">Event</th>
                    <th className="py-gutter-md px-gutter-lg">Camera</th>
                    <th className="py-gutter-md px-gutter-lg">Confidence</th>
                    <th className="py-gutter-md px-gutter-lg">Status</th>
                    <th className="py-gutter-md px-gutter-lg text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant font-body text-body-md">
                  {events.map((evt) => {
                    const isSelected = evt.id === selected?.id;
                    const badgeCls =
                      evt.status === 'resolved' || evt.published_to_citizens
                        ? 'bg-success-container text-on-success-container'
                        : evt.status === 'detected'
                          ? 'bg-error-container text-on-error-container'
                          : evt.status === 'action_taken'
                            ? 'bg-primary-container text-on-primary-container'
                            : evt.status === 'dismissed'
                              ? 'bg-surface-container text-on-surface-variant'
                              : 'bg-warning-container text-on-warning-container';

                    return (
                      <tr
                        key={evt.id}
                        onClick={() => {
                          setSelectedId(evt.id);
                          setFeedback(null);
                          setShowAssignRow(false);
                        }}
                        className={`cursor-pointer hover:bg-surface-container-low ${
                          isSelected ? 'bg-primary-container/40' : ''
                        }`}
                      >
                        <td className="py-gutter-md px-gutter-lg">
                          <p className="font-semibold text-on-surface">{evt.title}</p>
                          <p className="font-mono text-mono-sm text-on-surface-variant">{evt.id}</p>
                        </td>
                        <td className="py-gutter-md px-gutter-lg text-on-surface-variant">
                          {evt.camera_id}
                        </td>
                        <td className="py-gutter-md px-gutter-lg font-mono text-mono-sm tabular-nums">
                          {Math.round(evt.confidence * 100)}%
                        </td>
                        <td className="py-gutter-md px-gutter-lg">
                          <span
                            className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${badgeCls}`}
                          >
                            {evt.published_to_citizens && evt.status === 'confirmed'
                              ? 'Published'
                              : evt.status === 'under_review'
                                ? 'Reviewing'
                                : formatEventStatusLabel(evt.status, evt.published_to_citizens)}
                          </span>
                        </td>
                        <td className="py-gutter-md px-gutter-lg text-right font-mono text-mono-sm tabular-nums">
                          {formatShortTime(evt.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Detail Panel (5 cols) */}
          {selected && (
            <aside
              aria-label="Selected event review"
              className="xl:col-span-5 bg-surface-container-lowest border border-outline-variant rounded shadow-sm overflow-hidden flex flex-col"
            >
              <div className="relative">
                <img
                  src={selected.snapshot_url}
                  alt={`Detection snapshot for ${selected.id}`}
                  className="w-full h-56 object-cover"
                />
                <div
                  className="absolute border-2 border-secondary rounded-sm pointer-events-none"
                  style={{
                    left: `${selected.bounding_box?.x ?? 22}%`,
                    top: `${selected.bounding_box?.y ?? 44}%`,
                    width: `${selected.bounding_box?.w ?? 48}%`,
                    height: `${selected.bounding_box?.h ?? 40}%`,
                  }}
                >
                  <span className="inline-flex items-center px-gutter-sm py-0.5 bg-secondary text-on-secondary font-label text-label-sm rounded-sm -mt-6">
                    {selected.bounding_box?.label || 'Abnormality detected'}
                  </span>
                </div>
              </div>

              <div className="p-gutter-lg flex flex-col gap-gutter-lg">
                <div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {selected.id}
                    </span>
                    <span className="px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container font-label text-label-sm tabular-nums">
                      Confidence: <strong>{Math.round(selected.confidence * 100)}%</strong>
                    </span>
                  </div>
                  <h2 className="font-headline text-headline-md text-on-surface mt-gutter-xs">
                    {selected.title}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
                    {selected.camera_id} · {selected.area} ·{' '}
                    <span className="tabular-nums">{formatShortTime(selected.created_at)}</span>
                  </p>
                  {selected.assigned_team && (
                    <p className="font-label text-label-sm text-primary mt-gutter-xs">
                      Assigned: {selected.assigned_team}
                    </p>
                  )}
                </div>

                {showAssignRow && (
                  <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex items-center gap-gutter-sm">
                    <select
                      value={assignTeam}
                      onChange={(e) => setAssignTeam(e.target.value)}
                      className="flex-1 min-h-[40px] px-gutter-sm py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                    >
                      {TEAM_OPTIONS.map((team) => (
                        <option key={team} value={team}>
                          {team}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={assignMutation.isPending}
                      onClick={() => assignMutation.mutate({ id: selected.id, team: assignTeam })}
                      className="min-h-[40px] px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-sm"
                    >
                      Dispatch
                    </button>
                  </div>
                )}

                {/* Operator Action Buttons */}
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    disabled={confirmMutation.isPending}
                    onClick={() => confirmMutation.mutate(selected.id)}
                    className="min-h-[44px] px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    disabled={dismissMutation.isPending}
                    onClick={() => dismissMutation.mutate(selected.id)}
                    className="min-h-[44px] px-gutter-md py-gutter-xs rounded bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-md hover:bg-surface-container-low transition-colors duration-state-change disabled:opacity-60"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAssignRow((v) => !v)}
                    className="min-h-[44px] px-gutter-md py-gutter-xs rounded bg-surface-container-lowest text-primary border border-outline-variant font-label text-label-md hover:bg-primary-container transition-colors duration-state-change"
                  >
                    Assign team
                  </button>
                  <button
                    type="button"
                    disabled={publishMutation.isPending || selected.status === 'dismissed'}
                    onClick={() => publishMutation.mutate(selected.id)}
                    className="min-h-[44px] px-gutter-md py-gutter-xs rounded bg-secondary text-on-secondary font-label text-label-md hover:opacity-95 transition-opacity duration-state-change disabled:opacity-50"
                  >
                    {selected.published_to_citizens ? 'Published to citizens' : 'Publish to citizen app'}
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>
      )}
    </OpsShell>
  );
}
