import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  bankApi, inventoryApi, requestsApi,
  type BankInboxRequest, type PaginatedResponse, type RequestPriority, type StockUnit,
} from '../../lib/api';

const RANK: Record<RequestPriority, number> = { emergency: 0, urgent: 1, routine: 2 };

export const useInbox = () =>
  useQuery({
    queryKey: ['bank', 'inbox'],
    queryFn: ({ signal }) => requestsApi.getInbox<PaginatedResponse<BankInboxRequest>>({ limit: 100 }, signal),
    select: (d) => [...d.items].sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.createdAt.localeCompare(b.createdAt)),
    refetchInterval: 15_000,
  });

export const useBankOffers = () =>
  useQuery({
    queryKey: ['bank', 'offers'],
    queryFn: ({ signal }) => bankApi.listOffers(signal),
    select: (d) => d.items,
    refetchInterval: 15_000,
  });

export const useExpiredUnits = () =>
  useQuery({
    queryKey: ['bank', 'inventory', 'expired'],
    queryFn: ({ signal }) => inventoryApi.getExpired<PaginatedResponse<StockUnit>>({ limit: 100 }, signal),
    refetchInterval: 60_000,
  });

export const useExpiringUnits = (days: number) =>
  useQuery({
    queryKey: ['bank', 'inventory', 'expiring', days],
    queryFn: ({ signal }) =>
      inventoryApi.getStock<PaginatedResponse<StockUnit>>({ limit: 100, expiring_within_days: days }, signal),
    refetchInterval: 60_000,
  });

export const countOf = (d?: PaginatedResponse<unknown>) => (d ? d.total ?? d.items.length : 0);

/** A write that refreshes every bank query when it settles. */
export function useBankAction<V = void>(fn: (v: V) => Promise<unknown>, onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: onDone,
    onSettled: () => qc.invalidateQueries({ queryKey: ['bank'] }),
  });
}