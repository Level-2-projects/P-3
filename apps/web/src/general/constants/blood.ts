import type { BloodGroup, RequestPriority } from '../../lib/api';

export const BLOOD_GROUPS: readonly BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const COMPONENTS = ['red_cells', 'plasma', 'platelets', 'cryo', 'whole_blood'] as const;
export const PRIORITIES: readonly RequestPriority[] = ['routine', 'urgent', 'emergency'];

const LABELS: Record<string, string> = {
  red_cells: 'Red Cells', plasma: 'Plasma', platelets: 'Platelets',
  cryo: 'Cryoprecipitate', whole_blood: 'Whole Blood',
};

export const componentLabel = (v: string) => LABELS[v] ?? v;
export const isBloodGroup = (v: string): v is BloodGroup => (BLOOD_GROUPS as readonly string[]).includes(v);
export const isComponent = (v: string) => (COMPONENTS as readonly string[]).includes(v);
export const isPriority = (v: string): v is RequestPriority => (PRIORITIES as readonly string[]).includes(v);
export const splitGroup = (g: BloodGroup) => ({ abo: g.slice(0, -1), rh: g.slice(-1) });