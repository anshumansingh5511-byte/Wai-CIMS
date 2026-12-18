import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../api/client';
import { useI18n } from '../i18n/I18nContext';
import { CitizenShell } from './CitizenShell';

const CATEGORY_OPTIONS = [
  { key: 'Water', label: 'Water', icon: 'water_drop' },
  { key: 'Waste', label: 'Waste', icon: 'delete' },
  { key: 'Traffic', label: 'Traffic', icon: 'traffic' },
  { key: 'Safety', label: 'Safety', icon: 'shield' },
  { key: 'Infrastructure', label: 'Roads & Lights', icon: 'construction' },
];

export function ReportIssuePage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const initialCatParam = (searchParams.get('category') || '').toLowerCase();
  const mappedInitial =
    CATEGORY_OPTIONS.find((c) => c.key.toLowerCase() === initialCatParam)?.key || 'Water';

  const [category, setCategory] = useState<string>(mappedInitial);
  const [locationText, setLocationText] = useState('Main Bazaar Road, Near Datta Mandir, Wai 412803');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 17.9518, lng: 73.8916 });
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (fd: FormData) => api.createComplaint(fd),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['complaints', 'mine'] });
      void queryClient.invalidateQueries({ queryKey: ['ops', 'complaints'] });
      navigate(`/app/report/success/${created.id}`, { state: { complaint: created } });
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Unable to submit complaint.');
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setPhotoFile(file);
    if (file) {
      setPhotoPreview(URL.createObjectURL(file));
    } else {
      setPhotoPreview(null);
    }
  };

  const handleAutoDetect = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      () => {
        // Keep Wai default location if permission declined
      },
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!description.trim()) {
      setFormError('Please describe the issue before submitting.');
      return;
    }
    const fd = new FormData();
    fd.append('category', category);
    fd.append('location_text', locationText.trim());
    fd.append('description', description.trim());
    fd.append('lat', String(coords.lat));
    fd.append('lng', String(coords.lng));
    if (photoFile) {
      fd.append('photo', photoFile);
    }
    mutation.mutate(fd);
  };

  return (
    <CitizenShell mainClassName="flex-1 px-page-margin pt-gutter-xl flex flex-col gap-gutter-xl">
      <section>
        <h1 className="font-headline text-headline-lg text-on-surface">{t('reportIssue')}</h1>
        <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
          {t('reportIssueSubtitle')}
        </p>
      </section>

      {formError && (
        <div
          role="alert"
          className="p-gutter-md rounded bg-error-container text-on-error-container border border-outline-variant font-body text-body-md"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-xl">
        {/* Step 1: Category */}
        <fieldset className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <legend className="sr-only">{t('stepCategory')}</legend>
          <div className="flex items-center justify-between">
            <span className="font-title text-title-md text-on-surface">{t('stepCategory')}</span>
            <span className="font-label text-label-sm text-on-surface-variant">{t('required')}</span>
          </div>
          <div className="flex flex-wrap gap-gutter-sm">
            {CATEGORY_OPTIONS.map((item) => {
              const active = category === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(item.key)}
                  className={`inline-flex items-center gap-gutter-xs min-h-11 px-gutter-lg py-gutter-xs rounded-full font-label text-label-md transition-colors duration-state-change ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-lowest text-on-surface border border-outline-variant hover:border-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Step 2: Photo Upload */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface">{t('stepPhoto')}</h2>
            <span className="font-label text-label-sm text-on-surface-variant">{t('helpful')}</span>
          </div>
          <label className="flex flex-col items-center justify-center gap-gutter-sm p-gutter-xl rounded border-2 border-dashed border-outline-variant bg-surface-container-low cursor-pointer hover:border-primary transition-colors duration-state-change text-center">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Selected issue preview"
                className="w-full h-40 object-cover rounded-sm border border-outline-variant"
              />
            ) : (
              <>
                <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container inline-flex items-center justify-center">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    photo_camera
                  </span>
                </span>
                <span className="font-label text-label-lg text-primary">{t('takeOrChoosePhoto')}</span>
                <span className="font-body text-body-md text-on-surface-variant">
                  {t('photoHelpText')}
                </span>
              </>
            )}
            <input type="file" accept="image/*" onChange={handleFileChange} className="sr-only" />
          </label>
        </section>

        {/* Step 3: Auto-detected Location */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-on-surface">{t('stepLocation')}</h2>
            <button
              type="button"
              onClick={handleAutoDetect}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                my_location
              </span>
              {t('autoDetected')}
            </button>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">{t('streetOrLandmark')}</span>
            <div className="relative flex items-center">
              <span className="absolute left-gutter-md text-primary pointer-events-none" aria-hidden="true">
                <span className="material-symbols-outlined text-[20px]">location_on</span>
              </span>
              <input
                type="text"
                required
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                className="w-full min-h-[48px] pl-10 pr-gutter-lg py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </label>
        </section>

        {/* Step 4: Description */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-on-surface">{t('stepDescribe')}</h2>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">{t('detailsLabel')}</span>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Roadside water pipe leaking since morning near the temple corner..."
              className="w-full p-gutter-md rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </label>
        </section>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[52px] px-gutter-xl py-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            send
          </span>
          <span>{mutation.isPending ? 'Submitting...' : t('submitComplaint')}</span>
        </button>
      </form>
    </CitizenShell>
  );
}
