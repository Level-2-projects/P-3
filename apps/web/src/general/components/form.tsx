
import React from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

export const inputCls =
  'w-full h-11 px-space-md rounded-lg bg-surface-container-lowest border border-outline-variant text-on-surface font-body-md text-body-md placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 read-only:bg-surface-container read-only:text-secondary aria-[invalid=true]:border-error';

export const btnPrimary =
  'inline-flex items-center justify-center gap-space-xs bg-primary-container text-on-primary px-space-lg py-space-sm rounded-lg font-label-lg text-label-lg shadow-sm hover:bg-primary transition-all disabled:opacity-60 disabled:cursor-not-allowed';

export const btnSecondary =
  'inline-flex items-center justify-center gap-space-xs bg-surface-container text-on-surface px-space-lg py-space-sm rounded-lg font-label-lg text-label-lg hover:bg-surface-container-high transition-all disabled:opacity-60 disabled:cursor-not-allowed';

export const fieldA11y = (id: string, hasError: boolean) => ({
  id,
  'aria-invalid': hasError || undefined,
  'aria-describedby': hasError ? `${id}-error` : undefined,
});

export const Field: React.FC<{
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}> = ({ label, htmlFor, required, hint, error, children }) => (
  <div className="space-y-space-xs">
    <label htmlFor={htmlFor} className="block font-label-md text-label-md text-on-surface">
      {label}
      {required && <span className="text-error"> *</span>}
    </label>
    {children}
    {hint && !error && <p className="font-body-sm text-body-sm text-secondary">{hint}</p>}
    {error && (
      <p id={`${htmlFor}-error`} role="alert" className="font-body-sm text-body-sm text-error">
        {error}
      </p>
    )}
  </div>
);

export const ChipRadio: React.FC<{
  label: string;
  value: string;
  inputProps: UseFormRegisterReturn;
  tone?: 'default' | 'danger';
  mono?: boolean;
}> = ({ label, value, inputProps, tone = 'default', mono }) => (
  <label className="cursor-pointer">
    <input type="radio" value={value} className="peer sr-only" {...inputProps} />
    <span
      className={`flex items-center justify-center min-h-11 px-space-md rounded-lg border font-label-lg text-label-lg transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-primary-container/40 ${
        mono ? 'font-mono' : ''
      } ${
        tone === 'danger'
          ? 'border-error/40 text-error hover:bg-error-container peer-checked:bg-error peer-checked:text-on-error peer-checked:border-error'
          : 'border-outline-variant text-on-surface hover:bg-surface-container peer-checked:bg-primary-container peer-checked:text-on-primary peer-checked:border-primary-container'
      }`}
    >
      {label}
    </span>
  </label>
);