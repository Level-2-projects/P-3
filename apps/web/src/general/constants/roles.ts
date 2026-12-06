import type { UserRole } from '../../lib/api';

export const ROLE_META: Record<UserRole, { label: string; icon: string }> = {
  treating_doctor: { label: 'Treating doctor', icon: 'stethoscope' },
  center_physician: { label: 'Center physician', icon: 'medical_services' },
  blood_bank_manager: { label: 'Blood bank manager', icon: 'bloodtype' },
  lab_tech: { label: 'Lab technician', icon: 'biotech' },
  reception_nurse: { label: 'Reception nurse', icon: 'health_and_safety' },
  facility_admin: { label: 'Facility admin', icon: 'admin_panel_settings' },
  system_admin: { label: 'System admin', icon: 'shield_person' },
};
export const ROLES = Object.keys(ROLE_META) as UserRole[];
/** Roles that must belong to a blood center (SAD 6.4: users.center_id). */
export const CENTER_ROLES: readonly UserRole[] = ['center_physician', 'lab_tech', 'reception_nurse', 'blood_bank_manager'];
/** Roles that need a professional license number (SAD 6.4). */
export const LICENSE_ROLES: readonly UserRole[] = ['center_physician', 'treating_doctor'];