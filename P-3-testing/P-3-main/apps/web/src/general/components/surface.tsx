import React, { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { EmptyState } from './states';
import { btnPrimary, btnSecondary } from './form';

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
const TONE: Record<Tone, string> = {
  neutral: 'bg-surface-container text-secondary',
  primary: 'bg-primary-fixed text-primary',
  success: 'bg-success-container text-success',
  warning: 'bg-warning-container text-warning',
  danger: 'bg-error-container text-on-error-container',
  info: 'bg-secondary-container text-on-secondary-container',
};

export const btnDanger =
  'inline-flex items-center justify-center gap-space-xs bg-error text-on-error px-space-lg py-space-sm rounded-lg font-label-lg text-label-lg shadow-sm hover:opacity-90 transition-all disabled:opacity-60 disabled:cursor-not-allowed';

export const Pill: React.FC<{ tone?: Tone; icon?: string; children: React.ReactNode }> = ({ tone = 'neutral', icon, children }) => (
  <span className={`inline-flex items-center gap-1 font-label-sm text-label-sm px-space-sm py-0.5 rounded-full whitespace-nowrap ${TONE[tone]}`}>
    {icon && <span className="material-symbols-outlined text-[14px]">{icon}</span>}
    {children}
  </span>
);

const initials = (name?: string) =>
  (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

export const Avatar: React.FC<{ name?: string; size?: 'sm' | 'md' | 'lg' }> = ({ name, size = 'md' }) => {
  const cls = size === 'sm' ? 'w-9 h-9 text-label-md' : size === 'lg' ? 'w-14 h-14 text-title-lg' : 'w-11 h-11 text-label-lg';
  return (
    <span aria-hidden="true" className={`${cls} shrink-0 rounded-full bg-gradient-to-br from-primary-container to-primary text-on-primary font-semibold flex items-center justify-center ring-2 ring-surface-container-lowest shadow-sm`}>
      {initials(name)}
    </span>
  );
};

export const StatTile: React.FC<{
  icon: string; label: string; value: React.ReactNode; hint?: string; tone?: Tone; to?: string;
}> = ({ icon, label, value, hint, tone = 'primary', to }) => {
  const body = (
    <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-card border border-outline-variant/30 hover:-translate-y-0.5 hover:shadow-md transition-all flex items-center gap-space-md animate-fade-up">
      <span className={`material-symbols-outlined text-[26px] w-12 h-12 rounded-xl flex items-center justify-center ${TONE[tone]}`}>{icon}</span>
      <div className="min-w-0">
        <p className="font-mono text-headline-sm font-semibold text-on-surface leading-tight">{value}</p>
        <p className="font-label-md text-label-md text-secondary">{label}</p>
        {hint && <p className="font-body-sm text-body-sm text-outline">{hint}</p>}
      </div>
    </div>
  );
  return to ? (
    <Link to={to} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container/40">{body}</Link>
  ) : body;
};

export const SectionCard: React.FC<{
  title: string; icon?: string; action?: React.ReactNode; flush?: boolean; children: React.ReactNode;
}> = ({ title, icon, action, flush, children }) => (
  <section className="bg-surface-container-lowest rounded-xl shadow-card border border-outline-variant/30 overflow-hidden">
    <header className="flex items-center justify-between gap-space-md px-space-lg py-space-md border-b border-outline-variant/30 bg-surface-container-low/60">
      <div className="flex items-center gap-space-sm">
        {icon && <span className="material-symbols-outlined text-[20px] text-primary-container">{icon}</span>}
        <h2 className="font-title-md text-title-md text-on-surface">{title}</h2>
      </div>
      {action}
    </header>
    <div className={flush ? '' : 'p-space-lg'}>{children}</div>
  </section>
);

/** Numbered form section. Reusable for nurse / lab forms. */
export const FormSection: React.FC<{ step: number; icon: string; title: string; children: React.ReactNode }> = ({ step, icon, title, children }) => (
  <section className="bg-surface-container-lowest rounded-xl shadow-card border border-outline-variant/30 p-space-lg space-y-space-lg animate-fade-up">
    <div className="flex items-center gap-space-sm">
      <span className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-container to-primary text-on-primary font-mono text-label-md flex items-center justify-center">{step}</span>
      <span className="material-symbols-outlined text-[20px] text-outline">{icon}</span>
      <h2 className="font-title-md text-title-md text-on-surface">{title}</h2>
    </div>
    {children}
  </section>
);


export const Hero: React.FC<{
  eyebrow?: string; title: string; subtitle?: string; actions?: React.ReactNode; children?: React.ReactNode;
}> = ({ eyebrow, title, subtitle, actions, children }) => (
  <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary-container via-primary to-inverse-surface text-on-primary p-space-xl shadow-card">
    <div aria-hidden="true" className="absolute -top-16 -end-10 w-64 h-64 rounded-full bg-on-primary/10 blur-2xl" />
    <div aria-hidden="true" className="absolute -bottom-20 start-1/3 w-56 h-56 rounded-full bg-tertiary-fixed-dim/20 blur-3xl" />
    <div className="relative flex flex-wrap items-end justify-between gap-space-lg">
      <div className="space-y-space-xs max-w-2xl">
        {eyebrow && <p className="font-label-sm text-label-sm uppercase tracking-widest text-on-primary-container">{eyebrow}</p>}
        <h1 className="font-headline-lg text-headline-lg">{title}</h1>
        {subtitle && <p className="font-body-md text-body-md text-on-primary-container">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-space-sm">{actions}</div>}
    </div>
    {children && <div className="relative mt-space-lg">{children}</div>}
  </div>
);

export const SubNav: React.FC<{ items: { to: string; label: string; icon: string }[] }> = ({ items }) => (
  <nav aria-label="Section" className="bg-surface-container-lowest rounded-xl shadow-card border border-outline-variant/30 p-space-xs">
    <ul className="flex gap-space-xs overflow-x-auto">
      {items.map((i) => (
        <li key={i.to}>
          <NavLink
            to={i.to}
            className={({ isActive }) =>
              `flex items-center gap-space-xs px-space-md py-space-sm rounded-lg font-label-lg text-label-lg whitespace-nowrap transition-all ${
                isActive ? 'bg-primary-container text-on-primary shadow-sm' : 'text-secondary hover:bg-surface-container'
              }`
            }
          >
            <span className="material-symbols-outlined text-[18px]">{i.icon}</span>
            {i.label}
          </NavLink>
        </li>
      ))}
    </ul>
  </nav>
);

export const Segmented = <T extends string>({
  options, value, onChange,
}: { options: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) => (
  <div role="group" className="inline-flex bg-surface-container rounded-lg p-space-xs gap-space-xs">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        aria-pressed={o.value === value}
        onClick={() => onChange(o.value)}
        className={`flex items-center gap-space-xs px-space-md py-space-xs rounded-md font-label-md text-label-md transition-all ${
          o.value === value ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-secondary hover:text-on-surface'
        }`}
      >
        {o.label}
        {o.count != null && o.count > 0 && (
          <span className="font-mono text-[11px] bg-primary-container text-on-primary rounded-full px-1.5 leading-4">{o.count}</span>
        )}
      </button>
    ))}
  </div>
);

export const SearchInput: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string }> = ({ value, onChange, placeholder }) => (
  <div className="relative">
    <span className="material-symbols-outlined text-[20px] text-outline absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none">search</span>
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="w-full h-11 ps-10 pe-space-md rounded-lg bg-surface-container-lowest border border-outline-variant font-body-md text-body-md placeholder:text-outline focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20"
    />
  </div>
);

export const Modal: React.FC<{
  open: boolean; title: string; subtitle?: string; onClose: () => void;
  footer?: React.ReactNode; placement?: 'center' | 'end'; children: React.ReactNode;
}> = ({ open, title, subtitle, onClose, footer, placement = 'center', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  const end = placement === 'end';
  return (
    <div className={`fixed inset-0 z-50 flex ${end ? 'justify-end' : 'items-center justify-center p-space-md'} bg-inverse-surface/50 backdrop-blur-sm print:hidden`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`bg-surface-container-lowest shadow-pop flex flex-col w-full ${end ? 'max-w-lg h-full animate-slide-in' : 'max-w-xl max-h-[90vh] rounded-xl animate-scale-in'}`}
      >
        <header className="flex items-start justify-between gap-space-md px-space-lg py-space-md border-b border-outline-variant/40">
          <div>
            <h2 className="font-title-lg text-title-lg text-on-surface">{title}</h2>
            {subtitle && <p className="font-body-sm text-body-sm text-secondary">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-lg text-secondary hover:bg-surface-container">
            <span className="material-symbols-outlined text-[22px]">close</span>
          </button>
        </header>
        <div className="p-space-lg overflow-y-auto flex-1 space-y-space-md">{children}</div>
        {footer && <footer className="flex flex-wrap justify-end gap-space-sm px-space-lg py-space-md border-t border-outline-variant/40 bg-surface-container-low/60 rounded-b-xl">{footer}</footer>}
      </div>
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean; title: string; body: string; confirmLabel: string; cancelLabel: string;
  danger?: boolean; busy?: boolean; error?: string | null; onConfirm: () => void; onClose: () => void;
}> = ({ open, title, body, confirmLabel, cancelLabel, danger, busy, error, onConfirm, onClose }) => (
  <Modal
    open={open}
    title={title}
    onClose={onClose}
    footer={
      <>
        <button type="button" onClick={onClose} className={btnSecondary}>{cancelLabel}</button>
        <button type="button" disabled={busy} onClick={onConfirm} className={danger ? btnDanger : btnPrimary}>{confirmLabel}</button>
      </>
    }
  >
    <p className="font-body-md text-body-md text-on-surface">{body}</p>
    {error && <p role="alert" className="font-body-sm text-body-sm text-on-error-container bg-error-container rounded-lg px-space-md py-space-sm">{error}</p>}
  </Modal>
);

export interface Column<T> { key: string; header: string; cell: (row: T) => React.ReactNode; className?: string }

export function DataTable<T>({
  columns, rows, rowKey, onRowClick, loading, emptyIcon = 'inbox', emptyTitle, emptyBody,
}: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void;
  loading?: boolean; emptyIcon?: string; emptyTitle: string; emptyBody?: string;
}) {
  if (!loading && rows.length === 0) {
    return <div className="p-space-lg"><EmptyState icon={emptyIcon} title={emptyTitle} body={emptyBody} /></div>;
  }


  const safeRows = Array.isArray(rows) ? rows.filter((r): r is T => r != null) : [];

if (!loading && safeRows.length === 0) {
  return <div className="p-space-lg"><EmptyState icon={emptyIcon} title={emptyTitle} body={emptyBody} /></div>;
}
  return (
    <div className="overflow-x-auto" aria-busy={loading || undefined}>
      <table className="w-full text-start">
        <thead>
          <tr className="bg-surface-container-low">
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`px-space-lg py-space-sm font-label-md text-label-md text-secondary uppercase tracking-wide text-start ${c.className ?? ''}`}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 4 }, (_, i) => (
                <tr key={i} className="border-t border-outline-variant/30">
                  {columns.map((c) => (
                    <td key={c.key} className="px-space-lg py-space-md"><div className="h-4 rounded bg-surface-container animate-pulse" /></td>
                  ))}
                </tr>
              ))
            : rows.map((r) => (
                <tr
                  key={rowKey(r)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  onKeyDown={onRowClick ? (e) => e.key === 'Enter' && onRowClick(r) : undefined}
                  className={`border-t border-outline-variant/30 hover:bg-surface-container-low/70 transition-colors ${onRowClick ? 'cursor-pointer focus-visible:outline-none focus-visible:bg-surface-container-low' : ''}`}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-space-lg py-space-md font-body-md text-body-md text-on-surface ${c.className ?? ''}`}>{c.cell(r)}</td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
} 