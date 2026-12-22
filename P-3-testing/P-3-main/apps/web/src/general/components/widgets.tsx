import type { UnitStatus } from '../../lib/api';
import React, { useEffect, useState } from 'react';
import { Pill, type Tone } from './surface';
import type { RequestPriority } from '../../lib/api';
import enMessages from '../../../messages/en/doctor.json';
import enmessages from '../../../messages/en/bank.json';

const PRIORITY: Record<RequestPriority, { tone: Tone; icon: string }> = {
  routine: { tone: 'neutral', icon: 'schedule' },
  urgent: { tone: 'warning', icon: 'priority_high' },
  emergency: { tone: 'danger', icon: 'emergency' },
};

export const PriorityPill: React.FC<{ priority: RequestPriority }> = ({ priority }) => (
  <Pill tone={PRIORITY[priority].tone} icon={PRIORITY[priority].icon}>
    {enMessages.Doctor.common.priority[priority]}
  </Pill>
);

export const GroupBadge: React.FC<{ group: string; size?: 'md' | 'lg' }> = ({ group, size = 'md' }) => (
  <span
    className={`font-mono font-semibold text-primary-container bg-primary-fixed/40 rounded-full flex items-center justify-center shrink-0 ${
      size === 'lg' ? 'w-14 h-14 text-title-lg' : 'w-12 h-12'
    }`}
  >
    {group}
  </span>
);

export const Countdown: React.FC<{ until: string; endedLabel: string }> = ({ until, endedLabel }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.floor((Date.parse(until) - now) / 1000));
  if (left === 0) return <span className="text-error">{endedLabel}</span>;
  const h = Math.floor(left / 3600);
  const mm = String(Math.floor((left % 3600) / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  return (
    <span className={`font-mono ${left < 300 ? 'text-warning font-semibold' : ''}`}>
      {h > 0 ? `${h}:` : ''}{mm}:{ss}
    </span>
  );
};

export const Stepper: React.FC<{ steps: { label: string; done: boolean }[] }> = ({ steps }) => (
  <ol className="flex items-center gap-space-xs overflow-x-auto">
    {steps.map((s, i) => (
      <li key={s.label} className="flex items-center gap-space-xs">
        <span className={`flex items-center gap-1 font-label-sm text-label-sm px-space-sm py-0.5 rounded-full whitespace-nowrap ${s.done ? 'bg-success-container text-success' : 'bg-surface-container text-secondary'}`}>
          <span className="material-symbols-outlined text-[14px]">{s.done ? 'check_circle' : 'radio_button_unchecked'}</span>
          {s.label}
        </span>
        {i < steps.length - 1 && <span aria-hidden="true" className="w-4 h-px bg-outline-variant" />}
      </li>
    ))}
  </ol>
);
const UNIT_TONE: Record<UnitStatus, Tone> = {
  Quarantined: 'info', Blocked: 'danger', Released: 'success', Reserved: 'primary', Issued: 'primary',
  InTransit: 'info', Received: 'success', Returned: 'warning', Recalled: 'danger', Expired: 'danger', Discarded: 'neutral',
};
export const UnitStatusPill: React.FC<{ status: UnitStatus }> = ({ status }) => (
  <Pill tone={UNIT_TONE[status]}>{enmessages.Bank.unitStatus[status]}</Pill>
);