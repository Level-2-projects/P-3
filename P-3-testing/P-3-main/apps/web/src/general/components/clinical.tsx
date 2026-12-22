import React from 'react';
import enMessages from '../../../messages/en/doctor.json';
import type { RequestPriority, RequestStatus } from '../../lib/api';

const common = enMessages.Doctor.common;

const STATUS_LABELS: Record<RequestStatus, string> = {
  Open: 'Open',
  Covered: 'Covered',
  InFulfilment: 'In Fulfilment',
  Completed: 'Completed',
  PartiallyCompleted: 'Partially Completed',
  Unfulfilled: 'Unfulfilled',
  CancelRequested: 'Cancel Requested',
  Cancelled: 'Cancelled',
};

const STATUS_CLASS: Record<RequestStatus, string> = {
  Open: 'bg-amber-100 text-amber-800',
  Covered: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  InFulfilment: 'bg-sky-100 text-sky-800',
  Completed: 'bg-emerald-100 text-emerald-800',
  PartiallyCompleted: 'bg-teal-100 text-teal-800',
  Unfulfilled: 'bg-surface-container text-on-surface-variant',
  CancelRequested: 'bg-orange-100 text-orange-800',
  Cancelled: 'bg-error-container text-on-error-container',
};

const PRIORITY_CLASS: Record<RequestPriority, string> = {
  routine: 'bg-surface-container text-on-surface-variant',
  urgent: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  emergency: 'bg-primary-container text-on-primary',
};

export const StatusBadge: React.FC<{ status: RequestStatus }> = ({ status }) => (
  <span
    className={`inline-flex items-center rounded-full px-space-sm py-0.5 font-label-sm text-label-sm ${STATUS_CLASS[status]}`}
  >
    {STATUS_LABELS[status] ?? status}
  </span>
);

export const PriorityBadge: React.FC<{ priority: RequestPriority }> = ({ priority }) => (
  <span
    className={`inline-flex items-center rounded-full px-space-sm py-0.5 font-label-sm text-label-sm ${PRIORITY_CLASS[priority]}`}
  >
    {common.priority[priority] ?? priority}
  </span>
);

export const BloodGroupChip: React.FC<{ group: string }> = ({ group }) => (
  <span className="inline-flex h-8 min-w-10 items-center justify-center rounded-lg bg-primary-fixed px-space-sm font-mono text-label-md font-bold text-primary">
    {group}
  </span>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-col gap-space-md sm:flex-row sm:items-end sm:justify-between">
    <div className="flex flex-col gap-space-xs">
      <h1 className="font-headline-lg text-headline-lg text-on-surface">{title}</h1>
      {subtitle && <p className="font-body-md text-body-md text-secondary">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const QueryState: React.FC<{
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
}> = ({ isLoading, isError, isEmpty }) => {
  if (isLoading) {
    return (
      <p className="rounded-xl bg-surface-container-lowest p-space-md text-secondary">{common.loading}</p>
    );
  }
  if (isError) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 p-space-md text-red-800">
        {common.error}
      </p>
    );
  }
  if (isEmpty) {
    return (
      <p className="rounded-xl bg-surface-container-lowest p-space-md text-secondary">{common.empty}</p>
    );
  }
  return null;
};

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));