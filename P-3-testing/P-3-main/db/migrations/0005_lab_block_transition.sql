INSERT INTO public.unit_status_transitions (from_status, to_status, allowed_roles)
VALUES (
  'quarantined',
  'blocked',
  ARRAY['lab_tech']::public.user_role[]
)
ON CONFLICT (from_status, to_status) DO NOTHING;
