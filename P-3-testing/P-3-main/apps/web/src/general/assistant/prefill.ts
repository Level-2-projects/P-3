import { BLOOD_GROUPS, isBloodGroup, isComponent, isPriority } from '../constants/blood';
import type { BloodGroup, RequestPriority } from '../../lib/api';

export interface AssistantPrefill {
  component: string;
  group: BloodGroup;
  qtyrequested: number;
  priority: RequestPriority;
}

/** Only these four keys are ever read from a card (SAD 5.7). Everything is re-validated. */
export function readAssistantPrefill(state: unknown): AssistantPrefill | null {
  const raw = (state as { assistantPrefill?: Record<string, unknown> } | null)?.assistantPrefill;
  if (!raw || typeof raw !== 'object') return null;

  const component = String(raw.component_type ?? '');
  const group = `${String(raw.abo ?? '')}${String(raw.rh ?? '')}`;
  const qtyrequested = Number(raw.qtyrequested_requested);
  const priority = String(raw.priority ?? '');

  if (!isComponent(component) || !isBloodGroup(group) || !isPriority(priority)) return null;
  if (!Number.isFinite(qtyrequested)) return null;

  return { component, group, qtyrequested: Math.min(Math.max(Math.trunc(qtyrequested), 1), 20), priority };
}

export { BLOOD_GROUPS };