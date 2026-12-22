import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { type UseFormHandleSubmit } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  isApiError,
  newIdempotencyKey,
  requestsApi,
  type CreatedRequest,
} from '../../../lib/api';
import { buildBody, type FormValues } from '../newRequest.schema';

export function useCreateBloodRequest(handleSubmit: UseFormHandleSubmit<FormValues>) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const keyRef = useRef(newIdempotencyKey());

  const create = useMutation({
    mutationFn: ({ v }: { v: FormValues; print: boolean }) =>
      requestsApi.create<CreatedRequest>(buildBody(v), { idempotencyKey: keyRef.current }),
    onSuccess: async (res, { print }) => {
      await queryClient.invalidateQueries({ queryKey: ['requests'] });
      navigate(print ? `/doctor/print/request/${res.id}` : `/doctor/offers?request=${res.id}`);
    },
    onError: (err) => {
      if (!isApiError(err) || !err.isNetwork) keyRef.current = newIdempotencyKey();
    },
  });

  const submit = (print: boolean) => handleSubmit((v) => create.mutate({ v, print }));

  return { create, submit };
}