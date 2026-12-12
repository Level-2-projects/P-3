import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { btnSecondary, inputCls } from '../../../general/components/form';
import { ErrorAlert } from '../../../general/components/states';
import { errorText } from '../../../lib/apiErrors';
import { formatDateTime } from '../../../general/utils/formatters';
import { transfersApi, type TransferItem } from '../../../lib/api';
import enMessages from '../../../../messages/en/doctor.json';

const m = enMessages.Doctor.receipts;
const c = enMessages.Doctor.common;

export const UnitRow: React.FC<{ item: TransferItem }> = ({ item }) => {
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['requests'] });

  const receive = useMutation({ mutationFn: () => transfersApi.receiveItem(item.id, { condition: 'ok' }), onSettled: refresh });
  const reject = useMutation({
    mutationFn: () => transfersApi.returnItem(item.id, { reason }),
    onSuccess: () => setRejecting(false),
    onSettled: refresh,
  });

  const pending = item.status === 'dispatched';
  const busy = receive.isPending || reject.isPending;
  const statusLabel = (m.itemStatus as Record<string, string>)[item.status] ?? item.status;

  return (
    <li className="bg-surface-container-lowest p-space-md rounded-xl shadow-sm space-y-space-sm">
      <div className="flex flex-wrap items-center justify-between gap-space-md">
        <div className="flex items-center gap-space-md">
          <span className="font-mono font-semibold text-primary-container bg-primary-fixed/40 w-12 h-12 rounded-full flex items-center justify-center">
            {item.bloodGroup}
          </span>
          <div>
            <p className="font-mono text-title-md font-semibold text-on-surface">{item.unitNumber}</p>
            <p className="font-body-sm text-body-sm text-secondary">{m.expiry} {formatDateTime(item.expiryAt)}</p>
          </div>
        </div>

        {pending ? (
          <div className="flex flex-wrap gap-space-sm">
            <button
              type="button"
              disabled={busy || item.expiryException}
              onClick={() => receive.mutate()}
              className="inline-flex items-center gap-space-xs bg-primary-container text-on-primary px-space-lg py-space-sm rounded-lg font-label-lg text-label-lg hover:bg-primary disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {receive.isPending ? m.receiving : m.receive}
            </button>
            <button type="button" disabled={busy} onClick={() => setRejecting((v) => !v)} className={btnSecondary}>
              {m.reject}
            </button>
          </div>
        ) : (
          <span className={`font-label-sm text-label-sm px-space-sm py-0.5 rounded-full ${item.status === 'received' ? 'bg-success-container text-success' : 'bg-surface-container text-secondary'}`}>
            {statusLabel}
          </span>
        )}
      </div>

      {item.expiryException && pending && (
        <p role="alert" className="font-body-sm text-body-sm text-on-error-container bg-error-container rounded-lg px-space-md py-space-sm">
          {m.expiredInTransit}
        </p>
      )}

      {rejecting && pending && (
        <div className="flex flex-wrap items-center gap-space-sm">
          <label htmlFor={`reason-${item.id}`} className="sr-only">{m.rejectReason}</label>
          <select id={`reason-${item.id}`} value={reason} onChange={(ev) => setReason(ev.target.value)} className={`${inputCls} max-w-xs`}>
            <option value="">{m.rejectReason}</option>
            {Object.entries(m.returnReasons).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <button type="button" disabled={!reason || busy} onClick={() => reject.mutate()} className={btnSecondary}>
            {m.rejectConfirm}
          </button>
        </div>
      )}

      {(receive.isError || reject.isError) && <ErrorAlert message={errorText(c.errors, receive.error ?? reject.error)} />}
    </li>
  );
};