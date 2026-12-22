import React from 'react';
import componentsJson from '../../../messages/en/components.json';

interface ErrorPageProps {
  code: string;
  icon: string;
  title: string;
  description: string;
  children: React.ReactNode; // الأزرار
  details?: React.ReactNode; // للـ dev بس
}

/** مفيش أي dependency على router أو auth، عشان الـ ErrorBoundary يقدر يستخدمه. */
export const ErrorPage: React.FC<ErrorPageProps> = ({ code, icon, title, description, children, details }) => (
  <div dir="ltr" lang="en" className="min-h-screen w-full bg-background text-on-surface antialiased flex flex-col">
    <header className="h-16 bg-surface-container-lowest/95 backdrop-blur border-b border-outline-variant/40">
      <div className="max-w-7xl mx-auto px-margin h-full flex items-center gap-space-sm">
        <img src="/logo.svg" alt={componentsJson.generalHeader.systemLogoAlt} className="h-9 w-auto object-contain" />
        <span className="font-title-md text-title-md text-primary-container">{componentsJson.brandName}</span>
      </div>
    </header>

    <main className="flex-1 flex items-center justify-center px-margin-mobile md:px-margin py-space-xl">
      <section
        role="alert"
        className="anim-pop w-full max-w-2xl overflow-hidden rounded-xl bg-surface-container-lowest border border-outline-variant/30 shadow-md"
      >
        <div className="relative overflow-hidden bg-gradient-to-br from-primary-container via-primary to-inverse-surface text-on-primary p-space-xl">
          <div aria-hidden="true" className="absolute -top-16 -end-10 w-64 h-64 rounded-full bg-on-primary/10 blur-2xl" />
          <svg
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 w-full h-16 text-on-primary/25"
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            fill="none"
          >
            <path
              className="ecg"
              pathLength={1}
              d="M0 60 H380 L410 60 L430 20 L460 100 L480 40 L495 60 H760 L785 60 L805 10 L835 110 L855 45 L870 60 H1200"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div className="relative flex items-center gap-space-lg">
            <span className="material-symbols-outlined text-[40px] w-20 h-20 rounded-2xl bg-on-primary/15 backdrop-blur flex items-center justify-center">
              {icon}
            </span>
            <p className="font-mono font-bold text-[64px] leading-none tracking-tight">{code}</p>
          </div>
        </div>

        <div className="p-space-xl space-y-space-md">
          <h1 className="font-headline-md text-headline-md text-on-surface">{title}</h1>
          <p className="font-body-md text-body-md text-secondary">{description}</p>
          {details}
          <div className="flex flex-wrap gap-space-sm pt-space-sm">{children}</div>
        </div>
      </section>
    </main>
  </div>
);