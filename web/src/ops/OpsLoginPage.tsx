import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { WaiEmblem } from '../components/WaiEmblem';

export function OpsLoginPage() {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/ops';

  const [email, setEmail] = useState('suresh.kulkarni@wai.gov.in');
  const [password, setPassword] = useState('operator123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.loginStaff(email, password);
      setSession(res);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col items-center justify-center p-gutter-lg">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded p-gutter-xl shadow-sm flex flex-col gap-gutter-xl">
        <div className="flex items-center gap-gutter-md">
          <WaiEmblem />
          <div>
            <h1 className="font-headline text-headline-md text-on-surface leading-tight">
              Wai Municipal Command Center
            </h1>
            <p className="font-label text-label-sm text-on-surface-variant">
              Control Room &amp; Administrator Access
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-gutter-md rounded bg-error-container text-on-error-container border border-outline-variant font-body text-body-md"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Official email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="suresh.kulkarni@wai.gov.in"
              className="w-full min-h-[48px] px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Password</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[48px] px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-gutter-xl py-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in to Command Center'}
          </button>
        </form>

        <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-gutter-sm">
          <span className="font-label text-label-sm text-on-surface-variant">
            Development quick-fill accounts
          </span>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                setEmail('suresh.kulkarni@wai.gov.in');
                setPassword('operator123');
              }}
              className="min-h-[36px] px-gutter-sm py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant font-label text-label-sm text-on-surface hover:border-primary"
            >
              Operator (Suresh)
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail('admin@wai.gov.in');
                setPassword('admin123');
              }}
              className="min-h-[36px] px-gutter-sm py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant font-label text-label-sm text-on-surface hover:border-primary"
            >
              Admin (Anjali)
            </button>
          </div>
        </div>

        <p className="text-center font-body text-body-md text-on-surface-variant">
          Citizen portal?{' '}
          <Link to="/app" className="text-primary font-label font-semibold hover:underline">
            Return to Wai CIMS App
          </Link>
        </p>
      </div>
    </div>
  );
}
