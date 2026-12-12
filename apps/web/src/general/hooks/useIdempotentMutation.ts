import { useRef } from 'react';
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { isApiError, newIdempotencyKey } from '../../lib/api';

/** The key survives a network retry and changes after any server answer. */
export function useIdempotentMutation<V = void, R = unknown>(
  fn: (v: V, key: string) => Promise<R>,
  opts: { onSuccess?: (r: R) => void; invalidate?: QueryKey } = {},
) {
  const qc = useQueryClient();
  const key = useRef(newIdempotencyKey());
  return useMutation({
    mutationFn: (v: V) => fn(v, key.current),
    onSuccess: (r) => { key.current = newIdempotencyKey(); opts.onSuccess?.(r); },
    onError: (e) => { if (!isApiError(e) || !e.isNetwork) key.current = newIdempotencyKey(); },
    onSettled: () => (opts.invalidate ? qc.invalidateQueries({ queryKey: opts.invalidate }) : undefined),
  });
}
