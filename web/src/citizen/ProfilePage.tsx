import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { CitizenShell } from './CitizenShell';

export function ProfilePage() {
  const { user, refreshProfile, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const [notifEnabled, setNotifEnabled] = useState<boolean>(user?.notifications_enabled ?? true);
  const [saving, setSaving] = useState(false);

  const handleLanguageSwitch = async (nextLang: 'en' | 'mr') => {
    setLang(nextLang);
    if (user) {
      setSaving(true);
      try {
        await api.updateMe({ preferred_language: nextLang });
        await refreshProfile();
      } finally {
        setSaving(false);
      }
    }
  };

  const handleToggleNotif = async () => {
    const nextVal = !notifEnabled;
    setNotifEnabled(nextVal);
    if (user) {
      setSaving(true);
      try {
        await api.updateMe({ notifications_enabled: nextVal });
        await refreshProfile();
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <CitizenShell>
      <section>
        <h1 className="font-headline text-headline-lg text-on-surface">{t('profileSettings')}</h1>
        <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
          Wai Municipal Citizen Account &amp; Preferences
        </p>
      </section>

      {/* Account Card */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <span className="w-12 h-12 rounded-full bg-primary text-on-primary inline-flex items-center justify-center font-headline text-title-md">
            {user ? user.name.slice(0, 2).toUpperCase() : 'WC'}
          </span>
          <div>
            <h2 className="font-title text-title-md text-on-surface">
              {user ? user.name : 'Guest Citizen'}
            </h2>
            <p className="font-mono text-mono-sm text-on-surface-variant">
              {user?.phone || user?.email || 'Not signed in'}
            </p>
          </div>
        </div>
        {user ? (
          <button
            type="button"
            onClick={logout}
            className="min-h-[40px] px-gutter-md py-gutter-xs rounded border border-outline-variant font-label text-label-sm text-error hover:bg-error-container"
          >
            {t('signOut')}
          </button>
        ) : (
          <Link
            to="/app/login"
            className="min-h-[40px] px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-sm inline-flex items-center"
          >
            {t('signIn')}
          </Link>
        )}
      </section>

      {/* Language Switch */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-title text-title-md text-on-surface">{t('languagePref')}</h2>
          {saving && <span className="font-label text-label-sm text-primary">Saving...</span>}
        </div>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <button
            type="button"
            aria-pressed={lang === 'en'}
            onClick={() => void handleLanguageSwitch('en')}
            className={`min-h-[44px] px-gutter-md py-gutter-xs rounded font-label text-label-md border transition-colors duration-state-change ${
              lang === 'en'
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface-container-low text-on-surface border-outline-variant'
            }`}
          >
            English
          </button>
          <button
            type="button"
            aria-pressed={lang === 'mr'}
            onClick={() => void handleLanguageSwitch('mr')}
            className={`min-h-[44px] px-gutter-md py-gutter-xs rounded font-label text-label-md border transition-colors duration-state-change ${
              lang === 'mr'
                ? 'bg-primary text-on-primary border-primary'
                : 'bg-surface-container-low text-on-surface border-outline-variant'
            }`}
          >
            मराठी (Marathi)
          </button>
        </div>
      </section>

      {/* Notification Preference */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-title text-title-md text-on-surface">{t('notificationsPref')}</h2>
          <p className="font-body text-body-md text-on-surface-variant">{t('notificationsDesc')}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={notifEnabled}
          aria-label={t('notificationsPref')}
          onClick={() => void handleToggleNotif()}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-state-change ${
            notifEnabled ? 'bg-primary border-primary' : 'bg-surface-container border-outline'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-surface-container-lowest transition-transform duration-state-change ${
              notifEnabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </section>

      {/* Privacy Note */}
      <section className="bg-primary-container text-on-primary-container rounded p-gutter-lg flex items-start gap-gutter-sm">
        <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
          privacy_tip
        </span>
        <div>
          <h2 className="font-title text-title-md">{t('privacyAssurance')}</h2>
          <p className="font-body text-body-md mt-gutter-xs">{t('privacyAssuranceBody')}</p>
        </div>
      </section>

      {/* Command Center portal link */}
      <div className="text-center">
        <Link to="/ops/login" className="font-label text-label-md text-primary hover:underline">
          Wai Municipal Command Center (Operators &amp; Admins) →
        </Link>
      </div>
    </CitizenShell>
  );
}
