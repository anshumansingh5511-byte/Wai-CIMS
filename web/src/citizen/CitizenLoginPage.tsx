import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { CitizenShell } from './CitizenShell';

export function CitizenLoginPage() {
  const { t, lang, setLang } = useI18n();
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = (location.state as { from?: string } | null)?.from || '/app';

  const [phone, setPhone] = useState('+919823041209');
  const [name, setName] = useState('Rahul Deshmukh');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devHint, setDevHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.requestOtp(phone);
      setOtpSent(true);
      if (res.dev_otp_hint) {
        setDevHint(res.dev_otp_hint);
        setOtp(res.dev_otp_hint);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.verifyOtp(phone, otp, name);
      setSession(res);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <CitizenShell>
      <section className="flex items-start justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">{t('citizenSignInTitle')}</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            {t('citizenSignInSubtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLang(lang === 'en' ? 'mr' : 'en')}
          className="shrink-0 min-h-[40px] px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-sm text-on-surface"
        >
          {lang === 'en' ? 'मराठी' : 'English'}
        </button>
      </section>

      {error && (
        <div
          role="alert"
          className="p-gutter-md rounded bg-error-container text-on-error-container border border-outline-variant font-body text-body-md"
        >
          {error}
        </div>
      )}

      {!otpSent ? (
        <form
          onSubmit={handleRequestOtp}
          className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-lg"
        >
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">{t('mobileNumber')}</span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98230 41209"
              className="w-full min-h-[48px] px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-body-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Name (for new accounts)</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rahul Deshmukh"
              className="w-full min-h-[48px] px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-gutter-xl py-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
          >
            {loading ? 'Sending...' : t('sendOtp')}
          </button>
        </form>
      ) : (
        <form
          onSubmit={handleVerifyOtp}
          className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-lg"
        >
          {devHint && (
            <div className="p-gutter-md rounded bg-secondary-container text-on-secondary-container font-body text-body-md flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                info
              </span>
              <span>
                Dev mode OTP: <strong className="font-mono">{devHint}</strong>
              </span>
            </div>
          )}

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">{t('enterOtp')}</span>
            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
              className="w-full min-h-[48px] px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-mono text-headline-md tracking-widest focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>

          <div className="flex flex-col gap-gutter-sm">
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] px-gutter-xl py-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
            >
              {loading ? 'Verifying...' : t('verifyAndContinue')}
            </button>
            <button
              type="button"
              onClick={() => setOtpSent(false)}
              className="w-full min-h-[44px] px-gutter-lg py-gutter-xs rounded border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low"
            >
              Change mobile number
            </button>
          </div>
        </form>
      )}

      <div className="bg-primary-container text-on-primary-container rounded p-gutter-md flex items-start gap-gutter-sm">
        <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
          privacy_tip
        </span>
        <p className="font-body text-body-md">{t('privacyAssuranceBody')}</p>
      </div>

      <p className="text-center font-body text-body-md text-on-surface-variant">
        Municipal staff?{' '}
        <Link to="/ops/login" className="text-primary font-label font-semibold hover:underline">
          Command Center sign in
        </Link>
      </p>
    </CitizenShell>
  );
}
