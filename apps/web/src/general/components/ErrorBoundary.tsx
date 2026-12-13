import React from 'react';
import { ErrorPage } from './ErrorPage';
import { btnPrimary, btnSecondary } from './form';
import messages from '../../../messages/en/errorBoundary.json';

const t = messages.ErrorBoundary;

interface State { error: Error | null }

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <ErrorPage
        code="500"
        icon="error"
        title={t.type}
        description={t.description}
        details={
          import.meta.env.DEV ? (
            <details className="rounded-lg bg-surface-container-low p-space-md">
              <summary className="cursor-pointer font-label-md text-label-md text-secondary">{t.details}</summary>
              <pre className="mt-space-sm overflow-x-auto font-mono text-[12px] leading-5 text-on-surface">
                {error.message}
              </pre>
            </details>
          ) : null
        }
      >
        {/* <a> مش <Link> لأن الـ boundary برّه الـ Router، وكمان الـ reload بيمسح الحالة الخربانة */}
        <button type="button" onClick={() => window.location.reload()} className={btnPrimary}>
          <span className="material-symbols-outlined text-[20px]">refresh</span>
          {t.reload}
        </button>
        <a href="/" className={btnSecondary}>
          <span className="material-symbols-outlined text-[20px]">home</span>
          {t.home}
        </a>
      </ErrorPage>
    );
  }
}