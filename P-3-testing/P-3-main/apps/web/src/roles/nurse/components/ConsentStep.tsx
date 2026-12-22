import React, { useState } from 'react';
import { btnPrimary } from '../../../general/components/form';
import { ErrorAlert } from '../../../general/components/states';
import { SectionCard } from '../../../general/components/surface';
import { useIdempotentMutation } from '../../../general/hooks/useIdempotentMutation';
import { errorMessage } from '../../../lib/apiErrors';
import { donorsApi, isApiError } from '../../../lib/api';
import en from '../../../../messages/en/nurse.json';

const m = en.Nurse.intake.consent;
/** Confirm these codes with the backend. */
const ITEMS = [
  { key: 'donation', type: 'donation' },
  { key: 'testing', type: 'testing_notification' },
  { key: 'data', type: null }, // الباك لسه مفيهوش النوع ده
] as const;


export const ConsentStep: React.FC<{ visitId: string; onDone: () => void }> = ({ visitId, onDone }) => {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const save = useIdempotentMutation(
    async (_: void, key) => {
      for (const { type } of ITEMS) {
        if (!type) continue;
        try {
          await donorsApi.recordConsents(visitId, { type, formVersion: '1.0' }, { idempotencyKey: `${key}-${type}` });
        } catch (e) {
          if (!(isApiError(e) && e.code === 'CONSENT_ALREADY_RECORDED')) throw e;
        }
      }
    },
    { onSuccess: onDone },
  );
  return (
    <SectionCard title={m.title} icon="assignment_turned_in">
      <div className="space-y-space-md">
        <p className="font-body-sm text-body-sm text-secondary">{m.hint}</p>
        {ITEMS.map((i) => (
          <label key={i.key} className="flex items-start gap-space-sm cursor-pointer">
            <input type="checkbox" className="w-5 h-5 accent-primary-container" checked={!!checked[i.key]} onChange={(e) => setChecked((c) => ({ ...c, [i.key]: e.target.checked }))} />
            {m.items[i.key]}
          </label>
        ))}
        {save.isError && <ErrorAlert message={errorMessage(save.error)} />}
        <button type="button" className={btnPrimary} disabled={!ITEMS.every((i) => checked[i.key]) || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? m.submitting : m.submit}
        </button>
      </div>
    </SectionCard>
  );
};
