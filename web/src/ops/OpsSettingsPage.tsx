import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ErrorCard, LoadingCard } from '../components/StatusViews';
import { OpsShell } from './OpsShell';

export function OpsSettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';

  const {
    data: settings,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['ops', 'settings'],
    queryFn: api.getOpsSettings,
  });

  const { data: users } = useQuery({
    queryKey: ['ops', 'users'],
    queryFn: api.getOpsUsers,
  });

  const [intervalSec, setIntervalSec] = useState<number>(120);
  const [retentionDays, setRetentionDays] = useState<number>(30);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Admin add user modal/inline form
  const [showAddUser, setShowAddUser] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'operator' | 'admin'>('operator');
  const [newTitle, setNewTitle] = useState('');

  // Admin add camera form
  const [showAddCam, setShowAddCam] = useState(false);
  const [camId, setCamId] = useState('CAM-WAI-101');
  const [camName, setCamName] = useState('');
  const [camArea, setCamArea] = useState('');
  const [camWard, setCamWard] = useState('Ward 1');
  const [camUplink, setCamUplink] = useState('5G');
  const [camStream, setCamStream] = useState('/media/hls/scene_01/index.m3u8');

  useEffect(() => {
    if (settings) {
      setIntervalSec(settings.snapshot_interval_seconds);
      setRetentionDays(settings.retention_days);
    }
  }, [settings]);

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      api.updateOpsSettings({
        snapshot_interval_seconds: intervalSec,
        retention_days: retentionDays,
      }),
    onSuccess: () => {
      setFeedback('System settings saved.');
      void queryClient.invalidateQueries({ queryKey: ['ops', 'settings'] });
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Save failed'),
  });

  const addUserMutation = useMutation({
    mutationFn: () =>
      api.createOpsUser({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        title: newTitle || undefined,
      }),
    onSuccess: () => {
      setShowAddUser(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewTitle('');
      setFeedback('Staff user added.');
      void queryClient.invalidateQueries({ queryKey: ['ops', 'users'] });
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Could not add user'),
  });

  const addCameraMutation = useMutation({
    mutationFn: () =>
      api.createCamera({
        id: camId,
        name: camName,
        area: camArea,
        ward: camWard,
        uplink_type: camUplink,
        stream_url: camStream,
      }),
    onSuccess: () => {
      setShowAddCam(false);
      setCamName('');
      setCamArea('');
      setFeedback('Camera registered.');
      void queryClient.invalidateQueries({ queryKey: ['ops', 'cameras'] });
      void queryClient.invalidateQueries({ queryKey: ['ops', 'stats'] });
    },
    onError: (err) => setFeedback(err instanceof ApiError ? err.message : 'Could not register camera'),
  });

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    addUserMutation.mutate();
  };

  const handleAddCamera = (e: React.FormEvent) => {
    e.preventDefault();
    addCameraMutation.mutate();
  };

  return (
    <OpsShell mainClassName="flex-1 p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-xl max-w-5xl">
      <div>
        <h1 className="font-headline text-headline-lg text-on-surface">CIMS system settings</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Configure camera snapshot intervals, municipal retention policy, and operator access roles
        </p>
      </div>

      {!isAdmin && (
        <div className="px-gutter-lg py-gutter-sm rounded bg-secondary-container text-on-secondary-container border border-outline-variant font-body text-body-md">
          Viewing in operator read-only mode. Only Chief Municipal Officer / Admin accounts can modify system configuration.
        </div>
      )}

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
        <LoadingCard lines={4} />
      ) : isError ? (
        <ErrorCard onRetry={() => void refetch()} />
      ) : (
        <>
          {/* Snapshot & Retention Policy */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md text-on-surface">Snapshot interval</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Frequency at which public zone snapshots are captured for AI abnormality screening.
              </p>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Standard interval
                </span>
                <select
                  disabled={!isAdmin}
                  value={intervalSec}
                  onChange={(e) => setIntervalSec(Number(e.target.value))}
                  className="min-h-[44px] px-gutter-md py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-70"
                >
                  <option value={60}>Every 1 minute</option>
                  <option value={120}>Every 2 minutes (Recommended)</option>
                  <option value={300}>Every 5 minutes</option>
                  <option value={600}>Every 10 minutes</option>
                </select>
              </label>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md text-on-surface">Retention policy</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Automatic archival window for routine snapshots vs. verified incident evidence.
              </p>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Routine snapshot retention
                </span>
                <select
                  disabled={!isAdmin}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(Number(e.target.value))}
                  className="min-h-[44px] px-gutter-md py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-70"
                >
                  <option value={14}>14 days</option>
                  <option value={30}>30 days (Municipal Standard)</option>
                  <option value={90}>90 days</option>
                </select>
              </label>
            </div>
          </section>

          {/* User Roles Table */}
          <section
            aria-labelledby="roles-heading"
            className="bg-surface-container-lowest border border-outline-variant rounded shadow-sm overflow-hidden"
          >
            <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 id="roles-heading" className="font-headline text-headline-md text-on-surface">
                Command center user roles
              </h2>
              <div className="flex items-center gap-gutter-sm">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowAddCam((v) => !v)}
                      className="min-h-[40px] px-gutter-md py-gutter-xs rounded border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low"
                    >
                      + Register camera
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddUser((v) => !v)}
                      className="min-h-[40px] px-gutter-md py-gutter-xs rounded border border-outline-variant font-label text-label-md text-primary hover:bg-primary-container"
                    >
                      + Add user
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={!isAdmin || saveSettingsMutation.isPending}
                  onClick={() => saveSettingsMutation.mutate()}
                  className="min-h-[40px] px-gutter-lg py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity duration-state-change disabled:opacity-50"
                >
                  {saveSettingsMutation.isPending ? 'Saving...' : 'Save settings'}
                </button>
              </div>
            </div>

            {showAddUser && isAdmin && (
              <form
                onSubmit={handleAddUser}
                className="p-gutter-lg bg-surface-container-low border-b border-outline-variant grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm items-end"
              >
                <input
                  required
                  placeholder="Full name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                />
                <input
                  type="email"
                  required
                  placeholder="Email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                />
                <input
                  type="password"
                  required
                  placeholder="Password (min 6)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as 'operator' | 'admin')}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                >
                  <option value="operator">Operator</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  type="submit"
                  disabled={addUserMutation.isPending}
                  className="min-h-[40px] px-gutter-md rounded bg-primary text-on-primary font-label text-label-md"
                >
                  Create user
                </button>
              </form>
            )}

            {showAddCam && isAdmin && (
              <form
                onSubmit={handleAddCamera}
                className="p-gutter-lg bg-surface-container-low border-b border-outline-variant grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-gutter-sm items-end"
              >
                <input
                  required
                  placeholder="CAM-WAI-101"
                  value={camId}
                  onChange={(e) => setCamId(e.target.value)}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-mono text-mono-sm"
                />
                <input
                  required
                  placeholder="Camera name"
                  value={camName}
                  onChange={(e) => setCamName(e.target.value)}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                />
                <input
                  required
                  placeholder="Area"
                  value={camArea}
                  onChange={(e) => setCamArea(e.target.value)}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                />
                <input
                  required
                  placeholder="Ward"
                  value={camWard}
                  onChange={(e) => setCamWard(e.target.value)}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                />
                <select
                  value={camUplink}
                  onChange={(e) => setCamUplink(e.target.value)}
                  className="min-h-[40px] px-gutter-sm rounded bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                >
                  <option value="5G">5G</option>
                  <option value="ILL">Leased Line (ILL)</option>
                </select>
                <button
                  type="submit"
                  disabled={addCameraMutation.isPending}
                  className="min-h-[40px] px-gutter-md rounded bg-primary text-on-primary font-label text-label-md"
                >
                  Add camera
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant font-label text-label-sm text-on-surface-variant">
                    <th className="py-gutter-md px-gutter-lg">Operator</th>
                    <th className="py-gutter-md px-gutter-lg">Role</th>
                    <th className="py-gutter-md px-gutter-lg">Permissions</th>
                    <th className="py-gutter-md px-gutter-lg">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant font-body text-body-md">
                  {(users ?? []).map((u) => {
                    const perms =
                      u.role === 'admin'
                        ? 'Full Admin, Retention Policy, User Roles, Camera Registry'
                        : u.title?.includes('Engineer')
                          ? 'Camera Health Telemetry, Maintenance Dispatch'
                          : 'Live Wall, Confirm AI, Publish to Citizen App';

                    return (
                      <tr key={u.id}>
                        <td className="py-gutter-md px-gutter-lg font-semibold text-on-surface">
                          {u.name}
                        </td>
                        <td className="py-gutter-md px-gutter-lg">
                          {u.title || (u.role === 'admin' ? 'Administrator' : 'Operator')}
                        </td>
                        <td className="py-gutter-md px-gutter-lg text-on-surface-variant">
                          {perms}
                        </td>
                        <td className="py-gutter-md px-gutter-lg">
                          <span
                            className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                              u.is_active
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-surface-container text-on-surface-variant'
                            }`}
                          >
                            {u.is_active ? 'Active' : 'Disabled'}
                          </span>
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
