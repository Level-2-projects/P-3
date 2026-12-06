import React from 'react';

export const PageContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="max-w-7xl mx-auto px-margin py-space-xl space-y-space-xl">{children}</div>
);

export const PageHeading: React.FC<{
  badge?: string; title: string; subtitle?: string; action?: React.ReactNode; icon?: string;
}> = ({ badge, title, subtitle, action, icon }) => (
  <div className="flex flex-wrap items-center justify-between gap-space-md">
    <div className="flex items-center gap-space-md">
      {icon && (
        <span className="material-symbols-outlined text-[28px] w-14 h-14 rounded-xl bg-gradient-to-br from-primary-container to-primary text-on-primary flex items-center justify-center shadow-card">{icon}</span>
      )}
      <div>
        {badge && (
          <span className="inline-block font-label-sm text-label-sm text-primary bg-primary-fixed px-2.5 py-1 rounded-full mb-1">{badge}</span>
        )}
        <h1 className="font-headline-lg text-headline-lg text-on-surface">{title}</h1>
        {subtitle && <p className="font-body-md text-body-md text-secondary">{subtitle}</p>}
      </div>
    </div>
    {action}
  </div>
);

export const ErrorAlert: React.FC<{ message: string; retryLabel?: string; onRetry?: () => void }> = ({
  message,
  retryLabel,
  onRetry,
}) => (
  <div
    role="alert"
    className="bg-error-container text-on-error-container rounded-xl p-space-md flex flex-wrap items-center justify-between gap-space-md"
  >
    <span className="font-body-md text-body-md">{message}</span>
    {onRetry && retryLabel && (
      <button
        type="button"
        onClick={onRetry}
        className="bg-surface-container-lowest text-on-surface py-2 px-space-md rounded-lg font-label-lg text-label-lg hover:bg-surface-container-high"
      >
        {retryLabel}
      </button>
    )}
  </div>
);

export const ListSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-space-sm" aria-busy="true">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="h-16 rounded-xl bg-surface-container animate-pulse" />
    ))}
  </div>
);

export const EmptyState: React.FC<{ icon: string; title: string; body?: string }> = ({ icon, title, body }) => (
  <div className="bg-surface-container-lowest rounded-xl p-space-xl text-center space-y-space-sm">
    <span className="material-symbols-outlined text-[40px] text-outline">{icon}</span>
    <p className="font-title-md text-title-md text-on-surface">{title}</p>
    {body && <p className="font-body-sm text-body-sm text-secondary">{body}</p>}
  </div>
);