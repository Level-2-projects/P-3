import { useAuth } from './useAuth';
import type { UserRole } from '../../features/auth';

export const ROLE_DEFAULT_PATH: Record<UserRole, string> = {
  treating_doctor: '/doctor/home',
  center_physician: '/physician/decisions',
  blood_bank_manager: '/blood-bank/inbox',
  lab_tech: '/lab/queue',
  reception_nurse: '/nurse/intake',
  facility_admin: '/facility-admin/users',
  system_admin: '/system-admin/dashboard',
};

export function useRole() {
  const { user } = useAuth();
  const role = user?.role ?? null;

  const hasRole = (allowed: UserRole | readonly UserRole[]): boolean => {
    if (!role) return false;
    return Array.isArray(allowed) ? allowed.includes(role) : role === allowed;
  };

  return {
    role,
    hasRole,
    defaultPath: role ? ROLE_DEFAULT_PATH[role] : '/',
  };
}