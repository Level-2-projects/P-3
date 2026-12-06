import { useQuery } from '@tanstack/react-query';
import { adminApi, policyApi, type ActivePolicy, type KbStatus } from '../../lib/api';

export const useInstitutions = () =>
  useQuery({ queryKey: ['admin', 'institutions'], queryFn: ({ signal }) => adminApi.listInstitutions(signal), select: (d) => d.items });

export const useCenters = () =>
  useQuery({ queryKey: ['admin', 'centers'], queryFn: ({ signal }) => adminApi.listCenters(signal), select: (d) => d.items });

export const useUsers = () =>
  useQuery({ queryKey: ['admin', 'users'], queryFn: ({ signal }) => adminApi.listUsers(signal), select: (d) => d.items });

export const usePolicyDrafts = () =>
  useQuery({ queryKey: ['admin', 'policy', 'drafts'], queryFn: ({ signal }) => adminApi.listPolicyDrafts(signal), select: (d) => d.items, refetchInterval: 30_000 });

export const useActivePolicy = () =>
  useQuery({ queryKey: ['admin', 'policy', 'active'], queryFn: ({ signal }) => policyApi.getActive<ActivePolicy>(signal) });

export const useKb = (status: KbStatus) =>
  useQuery({ queryKey: ['admin', 'kb', status], queryFn: ({ signal }) => adminApi.listKb(status, signal), select: (d) => d.items, refetchInterval: 30_000 });