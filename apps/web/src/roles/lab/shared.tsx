import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { btnPrimary } from '../../general/components/form';
import { PageContainer } from '../../general/components/states';
import { Pill, SubNav, type Tone } from '../../general/components/surface';
import { BLOOD_GROUPS } from '../../general/constants/blood';
import type { BloodGroup, ResultStatus } from '../../lib/api';
import enMessages from '../../../messages/en.json';

const m = enMessages.Pages.Lab;

export const testLabel = (code: string) => (m.tests as Record<string, string>)[code] ?? code;

const RESULT_TONE: Record<ResultStatus, Tone> = {
  negative: 'success', reactive: 'danger', invalid: 'warning', inconclusive: 'warning', determined: 'info',
};
export const ResultPill: React.FC<{ status: ResultStatus; value?: string | null }> = ({ status, value }) => (
  <Pill tone={RESULT_TONE[status]}>{status === 'determined' && value ? value : m.resultStatus[status]}</Pill>
);

export const GroupPicker: React.FC<{ value: string; onChange: (g: BloodGroup) => void; label: string }> = ({ value, onChange, label }) => (
  <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-space-sm">
    {BLOOD_GROUPS.map((g) => (
      <button
        key={g}
        type="button"
        role="radio"
        aria-checked={value === g}
        onClick={() => onChange(g)}
        className={`h-12 rounded-xl border font-mono text-title-md font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container/40 ${
          value === g ? 'bg-primary-container text-on-primary border-primary-container shadow-card' : 'border-outline-variant text-on-surface hover:bg-surface-container'
        }`}
      >
        {g}
      </button>
    ))}
  </div>
);

/** Scanner-ready: a USB scanner types the code and presses Enter. */
const UnitScan: React.FC = () => {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = code.trim();
    if (!v) return;
    navigate(`/lab/results?unit=${encodeURIComponent(v)}`);
    setCode('');
  };
  return (
    <form onSubmit={submit} role="search" className="bg-surface-container-lowest rounded-xl shadow-card border border-outline-variant/30 p-space-sm flex items-center gap-space-sm">
      <span className="material-symbols-outlined text-[24px] text-primary-container ms-space-sm">barcode_scanner</span>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder={m.scan.placeholder}
        aria-label={m.scan.label}
        autoComplete="off"
        className="flex-1 min-w-0 h-11 bg-transparent font-mono text-body-md text-on-surface placeholder:text-outline focus:outline-none"
      />
      <button type="submit" disabled={!code.trim()} className={btnPrimary}>{m.scan.button}</button>
    </form>
  );
};

const NAV = [
  { to: '/lab/queue', label: m.nav.queue, icon: 'inbox' },
  { to: '/lab/results', label: m.nav.results, icon: 'fact_check' },
  { to: '/lab/crossmatch', label: m.nav.crossmatch, icon: 'compare_arrows' },
];

export const LabLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <PageContainer>
    <SubNav items={NAV} />
    <UnitScan />
    {children}
  </PageContainer>
);