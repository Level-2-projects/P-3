export const StatusBadge: React.FC<{ status: string; label: string }> = ({ status, label }) => {
  const tone: Record<string, string> = {
    DRAFT: 'bg-surface-container text-secondary',
    SUBMITTED: 'bg-amber-50 text-amber-700',
    OFFERED: 'bg-tertiary-fixed/30 text-tertiary-container',
    APPROVED: 'bg-emerald-50 text-emerald-700',
    FULFILLED: 'bg-emerald-50 text-emerald-700',
    CANCELLED: 'bg-red-50 text-red-800',
  };
  return (
    <span
      className={`inline-flex items-center font-label-sm text-label-sm px-space-sm py-0.5 rounded-full ${
        tone[status] ?? tone.DRAFT
      }`}
    >
      {label}
    </span>
  );
};