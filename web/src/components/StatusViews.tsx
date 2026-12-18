import { useI18n } from '../i18n/I18nContext';

export function LoadingCard({ lines = 3 }: { lines?: number }) {
  const { t } = useI18n();
  return (
    <div
      role="status"
      aria-label={t('loadingText')}
      className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg shadow-sm flex flex-col gap-gutter-md animate-pulse"
    >
      <div className="h-4 w-2/5 rounded bg-surface-container" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div key={idx} className="h-3.5 w-full rounded bg-surface-container-low" />
      ))}
    </div>
  );
}

export function ErrorCard({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      className="bg-error-container border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex items-start gap-gutter-sm text-on-error-container">
        <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
          error
        </span>
        <p className="font-body text-body-md">{message || t('errorLoading')}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start min-h-[40px] px-gutter-lg py-gutter-xs rounded bg-error text-on-error font-label text-label-md hover:opacity-95 transition-opacity duration-state-change"
        >
          {t('retry')}
        </button>
      )}
    </div>
  );
}

export function EmptyCard({
  icon = 'inbox',
  title,
  description,
}: {
  icon?: string;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-xl shadow-sm flex flex-col items-center text-center gap-gutter-sm">
      <span className="w-12 h-12 rounded-full bg-surface-container-low text-on-surface-variant inline-flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {icon}
        </span>
      </span>
      <h3 className="font-title text-title-md text-on-surface">{title}</h3>
      <p className="font-body text-body-md text-on-surface-variant max-w-sm">{description}</p>
    </div>
  );
}
