import enMessages from '../../../../messages/en/doctor.json';


import React from 'react';
import { btnPrimary, btnSecondary } from '../../../general/components/form';
import { formatDateTime } from '../../../general/utils/formatters';
import { type OfferStatus, type RequestOffer } from '../../../lib/api';
import { HoldCountdown } from './HoldCountdown';

const m = enMessages.Doctor.requestOffers;
const c = enMessages.Doctor.common;
const INACTIVE: readonly OfferStatus[] = ['declined', 'expired', 'failed', 'released', 'returned'];

const statusTone = (s: OfferStatus) =>
  s === 'offered'
    ? 'bg-primary-fixed text-primary'
    : s === 'received'
      ? 'bg-success-container text-success'
      : INACTIVE.includes(s)
        ? 'bg-surface-container text-secondary'
        : 'bg-secondary-container text-on-secondary-container';

export const OfferCard: React.FC<{
  offer: RequestOffer;
  isBest: boolean;
  busy: boolean;
  disabled: boolean;
  onApprove: (id: string) => void;
}> = ({ offer, isBest, busy, disabled, onApprove }) => {
  const label = (m.offerStatus as Record<string, string>)[offer.status] ?? offer.status;
  return (
    <li
      className={`bg-surface-container-lowest p-space-md rounded-xl shadow-sm flex flex-wrap items-center justify-between gap-space-md ${
        isBest ? 'ring-2 ring-primary-container' : ''
      }`}
    >
      <div className="space-y-space-xs">
        <div className="flex flex-wrap items-center gap-space-sm">
          <p className="font-title-md text-title-md text-on-surface">{offer.centerName}</p>
          {isBest && (
            <span className="font-label-sm text-label-sm bg-primary-container text-on-primary px-space-sm py-0.5 rounded-full">{m.best}</span>
          )}
          {offer.tooFar && (
            <span className="font-label-sm text-label-sm bg-warning-container text-warning px-space-sm py-0.5 rounded-full">{m.tooFar}</span>
          )}
          <span className={`font-label-sm text-label-sm px-space-sm py-0.5 rounded-full ${statusTone(offer.status)}`}>{label}</span>
        </div>
        <p className="font-body-sm text-body-sm text-secondary">
          <span className="font-mono">{offer.qtyrequestedOffered}</span> {c.units}
          {offer.distanceKm != null && <> · <span className="font-mono">{offer.distanceKm}</span> km</>}
          {offer.etaMinutes != null && (
            <> · ~<span className="font-mono">{offer.etaMinutes}</span> min{offer.etaIsEstimate && ` (${m.estimate})`}</>
          )}
          {offer.unitExpiry && <> · {m.expiry} {formatDateTime(offer.unitExpiry)}</>}
        </p>
        {offer.status === 'offered' && offer.holdUntil && (
          <p className="font-label-md text-label-md text-secondary">
            {m.holdLeft} <HoldCountdown until={offer.holdUntil} />
          </p>
        )}
      </div>

      {offer.status === 'offered' && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onApprove(offer.id)}
          className={isBest ? btnPrimary : btnSecondary}
        >
          {busy ? m.approving : m.approve}
        </button>
      )}
    </li>
  );
};