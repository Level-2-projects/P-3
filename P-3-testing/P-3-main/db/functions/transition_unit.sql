CREATE OR REPLACE FUNCTION public.transition_unit(
  p_unit_id uuid,
  p_to_status public.unit_status,
  p_actor_id uuid,
  p_reason_code text,
  p_expected_version integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor_role public.user_role;
  v_actor_center_id uuid;
  v_unit public.blood_units%ROWTYPE;
  v_allowed_roles public.user_role[];
  v_version integer;
  v_previous_transition_flag text;
BEGIN
  SELECT role, center_id
  INTO v_actor_role, v_actor_center_id
  FROM public.users
  WHERE id = p_actor_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ACTOR_NOT_FOUND';
  END IF;

  SELECT *
  INTO v_unit
  FROM public.blood_units
  WHERE id = p_unit_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'UNIT_NOT_FOUND';
  END IF;

  IF v_unit.version <> p_expected_version THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'UNIT_VERSION_CONFLICT';
  END IF;

  SELECT allowed_roles
  INTO v_allowed_roles
  FROM public.unit_status_transitions
  WHERE from_status = v_unit.status
    AND to_status = p_to_status;

  IF NOT FOUND OR NOT (v_actor_role = ANY(v_allowed_roles)) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'UNIT_TRANSITION_NOT_ALLOWED';
  END IF;

  IF p_to_status = 'reserved' THEN
    IF v_unit.status <> 'released'
      OR v_actor_role <> 'blood_bank_manager'
      OR v_actor_center_id IS DISTINCT FROM v_unit.center_id THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'UNIT_SCOPE_DENIED';
    END IF;

    IF v_unit.expiry_at <= now() + interval '60 minutes'
      OR v_unit.expiry_exception THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'UNIT_NOT_RESERVABLE';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.reservation_items
      WHERE unit_id = p_unit_id
        AND active = true
    ) THEN
      RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'UNIT_ALREADY_RESERVED';
    END IF;
  END IF;

  v_previous_transition_flag := current_setting('bloodnet.transition_unit', true);
  PERFORM set_config('bloodnet.transition_unit', 'on', true);

  UPDATE public.blood_units
  SET status = p_to_status,
      version = version + 1
  WHERE id = p_unit_id
    AND version = p_expected_version
  RETURNING version INTO v_version;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'UNIT_VERSION_CONFLICT';
  END IF;

  INSERT INTO public.unit_events (
    unit_id,
    event_type,
    from_status,
    to_status,
    actor_id,
    event_at,
    reason_code,
    meta
  )
  VALUES (
    p_unit_id,
    'status_transition',
    v_unit.status,
    p_to_status,
    p_actor_id,
    now(),
    p_reason_code,
    jsonb_build_object('version', v_version)
  );

  PERFORM set_config(
    'bloodnet.transition_unit',
    coalesce(v_previous_transition_flag, ''),
    true
  );

  RETURN v_version;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_blood_unit_status_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_release_ok boolean;
  v_release_failures text[];
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status
    AND current_setting('bloodnet.transition_unit', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'USE_TRANSITION_UNIT';
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'released' THEN
    SELECT gate.ok, gate.failures
    INTO v_release_ok, v_release_failures
    FROM public.unit_release_ready(NEW.id) gate;

    IF NOT COALESCE(v_release_ok, false) THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0001',
        MESSAGE = 'UNIT_RELEASE_GATE_FAILED',
        DETAIL = array_to_string(v_release_failures, ',');
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
