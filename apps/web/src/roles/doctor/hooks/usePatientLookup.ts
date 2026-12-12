import { useEffect, useRef } from 'react';
import { type UseFormSetValue } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { requestsApi, type PatientLookupResult } from '../../../lib/api';
import { digits, type FormValues } from '../newRequest.schema';

export function usePatientLookup(nationalIdValue: string | undefined, setValue: UseFormSetValue<FormValues>) {
  const lookup = useMutation({
    mutationFn: (nationalId: string) => requestsApi.lookupPatient<PatientLookupResult>({ nationalId }),
    onSuccess: (res) => {
      if (!res.found) return;
      setValue('fullName', res.fullName ?? '', { shouldValidate: true });
      setValue('address', res.address ?? '', { shouldValidate: true });
      autofilled.current = true;
    },
  });

  const lastLookup = useRef('');
  const autofilled = useRef(false);
  const nid = digits(nationalIdValue ?? '');

  useEffect(() => {
    if (nid.length !== 14) {
      if (lastLookup.current) {
        lastLookup.current = '';
        lookup.reset();
        if (autofilled.current) {
          setValue('fullName', '');
          setValue('address', '');
          autofilled.current = false;
        }
      }
      return;
    }
    if (nid === lastLookup.current) return;
    lastLookup.current = nid;
    lookup.mutate(nid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nid]);

  const known = lookup.data?.found === true;

  return { lookup, nid, known };
}