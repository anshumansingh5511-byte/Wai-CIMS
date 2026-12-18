import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../api/client';
import type { Complaint } from '../api/types';
import { EmptyCard, ErrorCard, LoadingCard } from '../components/StatusViews';
import { formatComplaintStatusLabel } from '../utils/formatters';
import { OpsShell } from './OpsShell';

const DESK_OPTIONS = [
  'Ward 2 Water Desk',
  'Sanitation Supervisor',
  'Electrical Team',
  'Traffic Control',
  'Public Works Dept',
];

export function OpsCitizenReportsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [statusVal, setStatusVal] = useState<string>('action_taken');
  const [deskVal, setDeskVal] = useState<string>(DESK_OPTIONS[0]);
  const [responseText, setResponseText] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const {
    data: complaints,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['ops', 'complaints', search],
    queryFn: () => api.getOpsComplaints({ q: search || undefined }),
  });

  useEffect(() => {
    if (complaints && complaints.length > 0 && !complaints.some((c) => c.id === selectedId)) {
      setSelectedId(complaints[0].id);
    }
  }, [complaints, selectedId]);

  const selected: Complaint | undefined =
    complaints?.find((c) => c.id === selectedId) ?? complaints?.[0];

  useEffect(() => {
    if (selected) {
      setStatusVal(selected.status);
      setDeskVal(selected.assigned_desk || DESK_OPTIONS[0]);
      const lastResp = selected.responses?.[selected.responses.length - 1]?.message;
      setResponseText(
        lastResp || 'Team has been notified and field verification is in progress.',
      );
    }
  }, [selected]);

  const respondMutation = useMutation({
    mutationFn: (payload: { id: string; message: string; status: string; assigned_desk: string }) =>
      api.respondOpsComplaint(payload.id, {
        message: payload.message,
        status: payload.status,
        assigned_desk: payload.assigned_desk,
      }),
    onSuccess: () => {
      setFeedback('Update sent to citizen.');
      void queryClient.invalidateQueries({ queryKey: ['ops', 'complaints'] });
      void queryClient.invalidateQueries({ queryKey: ['ops', 'stats'] });
      void queryClient.invalidateQueries({ queryKey: ['complaints', 'mine'] });
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Failed to send update'),
  });

  return (
    <OpsShell
      searchPlaceholder="Search complaint ID, issue, or location..."
      searchValue={search}
      onSearchChange={setSearch}
    >
      <div>
        <h1 className="font-headline text-headline-lg text-on-surface">Citizen reports</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Issues submitted from the Wai CIMS mobile app · Assign officers and send status updates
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
      ) : !complaints || complaints.length === 0 ? (
        <EmptyCard
          icon="assignment"
          title="No citizen complaints found"
          description="Submitted complaints from citizens will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-xl items-start">
          {/* Reports Table (7 cols) */}
          <section
            aria-label="Submitted citizen complaints"
            className="xl:col-span-7 bg-surface-container-lowest border border-outline-variant rounded shadow-sm overflow-hidden"
          >
            <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-surface-container-low border-b border-outline-variant font-label text-label-sm text-on-surface-variant">
                    <th className="py-gutter-md px-gutter-lg">Complaint ID</th>
                    <th className="py-gutter-md px-gutter-lg">Issue &amp; Location</th>
                    <th className="py-gutter-md px-gutter-lg">Assignee</th>
                    <th className="py-gutter-md px-gutter-lg">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant font-body text-body-md">
                  {complaints.map((cmp) => {
                    const isSelected = cmp.id === selected?.id;
                    const badgeCls =
                      cmp.status === 'resolved'
                        ? 'bg-success-container text-on-success-container'
                        : cmp.status === 'action_taken'
                          ? 'bg-warning-container text-on-warning-container'
                          : 'bg-secondary-container text-on-secondary-container';

                    return (
                      <tr
                        key={cmp.id}
                        onClick={() => {
                          setSelectedId(cmp.id);
                          setFeedback(null);
                        }}
                        className={`cursor-pointer hover:bg-surface-container-low ${
                          isSelected ? 'bg-primary-container/40' : ''
                        }`}
                      >
                        <td
                          className={`py-gutter-md px-gutter-lg font-mono text-mono-sm tabular-nums ${
                            isSelected ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                        >
                          {cmp.id}
                        </td>
                        <td className="py-gutter-md px-gutter-lg">
                          <p className="font-semibold text-on-surface">{cmp.title}</p>
                          <p className="text-on-surface-variant">
                            {cmp.location_text.split(',')[0]} · {cmp.citizen_name || 'Citizen'}
                          </p>
                        </td>
                        <td className="py-gutter-md px-gutter-lg text-on-surface">
                          {cmp.assigned_desk || 'Unassigned'}
                        </td>
                        <td className="py-gutter-md px-gutter-lg">
                          <span
                            className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${badgeCls}`}
                          >
                            {formatComplaintStatusLabel(cmp.status)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Response Box Panel (5 cols) */}
          {selected && (
            <aside
              aria-label="Respond to citizen complaint"
              className="xl:col-span-5 bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-lg"
            >
              <div className="flex items-start justify-between gap-gutter-sm pb-gutter-md border-b border-outline-variant">
                <div>
                  <span className="font-mono text-mono-sm text-primary tabular-nums">
                    {selected.id}
                  </span>
                  <h2 className="font-headline text-headline-md text-on-surface mt-gutter-xs">
                    {selected.title}
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Submitted by {selected.citizen_name || 'Citizen'}{' '}
                    {selected.citizen_phone ? `(${selected.citizen_phone})` : ''}
                  </p>
                </div>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-sm shrink-0">
                  {formatComplaintStatusLabel(selected.status)}
                </span>
              </div>

              {selected.photo_url && (
                <img
                  src={selected.photo_url}
                  alt={selected.title}
                  className="w-full h-36 object-cover rounded-sm border border-outline-variant"
                />
              )}

              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-on-surface-variant">Status</span>
                  <select
                    value={statusVal}
                    onChange={(e) => setStatusVal(e.target.value)}
                    className="min-h-10 px-gutter-md py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    <option value="submitted">Submitted</option>
                    <option value="under_review">Under review</option>
                    <option value="action_taken">Action taken</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-on-surface-variant">Assignee</span>
                  <select
                    value={deskVal}
                    onChange={(e) => setDeskVal(e.target.value)}
                    className="min-h-10 px-gutter-md py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    {DESK_OPTIONS.map((desk) => (
                      <option key={desk} value={desk}>
                        {desk}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">
                  Response to citizen (visible in mobile app)
                </span>
                <textarea
                  rows={3}
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value)}
                  className="w-full p-gutter-md rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <button
                type="button"
                disabled={respondMutation.isPending || !responseText.trim()}
                onClick={() =>
                  respondMutation.mutate({
                    id: selected.id,
                    message: responseText,
                    status: statusVal,
                    assigned_desk: deskVal,
                  })
                }
                className="w-full min-h-[48px] px-gutter-xl py-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
              >
                {respondMutation.isPending ? 'Sending...' : 'Send update to citizen'}
              </button>
            </aside>
          )}
        </div>
      )}
    </OpsShell>
  );
}
