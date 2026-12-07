import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { labApi, type LabOrder, type LabUnit } from '../../lib/api';

/** Test code of the blood-group typing order (Appendix A: ABO/Rh). Confirm the real code with the backend. */
export const ABO_RH_CODE = 'ABO_RH';

export const useLabUnits = () =>
  useQuery({ queryKey: ['lab', 'units'], queryFn: ({ signal }) => labApi.listUnits(signal), select: (d) => d.items, refetchInterval: 15_000 });

export const useLabTyping = () =>
  useQuery({ queryKey: ['lab', 'typing'], queryFn: ({ signal }) => labApi.listTyping(signal), select: (d) => d.items, refetchInterval: 15_000 });

export const useLabCrossmatches = () =>
  useQuery({ queryKey: ['lab', 'crossmatch'], queryFn: ({ signal }) => labApi.listCrossmatches(signal), select: (d) => d.items, refetchInterval: 15_000 });

export const pendingOrders = (u: LabUnit): LabOrder[] => u.orders.filter((o) => !o.current);
export const awaitingReview = (u: LabUnit): LabOrder[] => u.orders.filter((o) => o.current && !o.current.review);

/** A write that refreshes the lab queues, and the bank screens that wait on them (crossmatch, typing). */
export function useLabAction<V = void>(fn: (v: V) => Promise<unknown>, onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: onDone,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['lab'] });
      void qc.invalidateQueries({ queryKey: ['bank'] });
    },
  });
}   