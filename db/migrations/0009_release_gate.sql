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
--> statement-breakpoint
INSERT INTO public.unit_status_transitions (from_status, to_status, allowed_roles)
VALUES
  ('quarantined', 'released', ARRAY['center_physician']::public.user_role[]),
  ('quarantined', 'blocked', ARRAY['lab_tech']::public.user_role[]),
  ('blocked', 'quarantined', ARRAY['center_physician']::public.user_role[]),
  ('blocked', 'discarded', ARRAY['center_physician']::public.user_role[]),
  ('released', 'blocked', ARRAY['center_physician', 'blood_bank_manager']::public.user_role[]),
  ('quarantined', 'expired', ARRAY['blood_bank_manager']::public.user_role[]),
  ('released', 'expired', ARRAY['blood_bank_manager']::public.user_role[]),
  ('reserved', 'expired', ARRAY['blood_bank_manager']::public.user_role[]),
  ('expired', 'discarded', ARRAY['blood_bank_manager']::public.user_role[]),
  ('recalled', 'discarded', ARRAY['center_physician', 'blood_bank_manager']::public.user_role[]),
  ('recalled', 'quarantined', ARRAY['center_physician', 'blood_bank_manager']::public.user_role[]),
  ('returned', 'quarantined', ARRAY['center_physician', 'blood_bank_manager']::public.user_role[]),
  ('returned', 'discarded', ARRAY['center_physician']::public.user_role[])
ON CONFLICT (from_status, to_status) DO NOTHING;

--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.unit_release_ready(p_unit_id uuid)
RETURNS TABLE(ok boolean, failures text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_unit public.blood_units%ROWTYPE;
  v_policy_id uuid;
  v_required_tests jsonb;
  v_test_code text;
  v_order_id uuid;
  v_result_id uuid;
  v_result_status public.lab_result_status;
  v_result_value jsonb;
  v_performed_by uuid;
  v_has_blood_group boolean := false;
  v_results_hash text;
  v_shelf_life_days integer;
  v_collected_at timestamptz;
  v_failures text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO v_unit
  FROM public.blood_units
  WHERE id = p_unit_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, ARRAY['UNIT_NOT_FOUND']::text[];
    RETURN;
  END IF;

  SELECT id INTO v_policy_id
  FROM public.policy_versions
  WHERE status = 'active'
  ORDER BY version_no DESC
  LIMIT 1;

  IF v_policy_id IS NULL THEN
    v_failures := array_append(v_failures, 'ACTIVE_POLICY_MISSING');
  ELSE
    SELECT value INTO v_required_tests
    FROM public.policy_parameters
    WHERE policy_version_id = v_policy_id
      AND code = 'lab.required_tests'
      AND verification_status = 'verified'
    LIMIT 1;

    IF v_required_tests IS NULL OR jsonb_typeof(v_required_tests) <> 'array' THEN
      v_failures := array_append(v_failures, 'REQUIRED_TEST_POLICY_MISSING');
    ELSE
      FOR v_test_code IN
        SELECT jsonb_array_elements_text(v_required_tests)
      LOOP
        IF v_test_code IN ('ABO', 'Rh', 'ABO/Rh') THEN
          v_has_blood_group := true;
        END IF;

        SELECT id INTO v_order_id
        FROM public.lab_test_orders
        WHERE unit_id = p_unit_id
          AND test_code = v_test_code
        ORDER BY id
        LIMIT 1;

        IF v_order_id IS NULL THEN
          v_failures := array_append(v_failures, 'MISSING_ORDER:' || v_test_code);
          CONTINUE;
        END IF;

        SELECT r.id, r.result_status, r.value, r.performed_by
        INTO v_result_id, v_result_status, v_result_value, v_performed_by
        FROM public.lab_results r
        WHERE r.order_id = v_order_id
          AND NOT EXISTS (
            SELECT 1 FROM public.lab_results newer
            WHERE newer.supersedes_id = r.id
          )
        ORDER BY r.retest_round DESC, r.performed_at DESC, r.id DESC
        LIMIT 1;

        IF v_result_id IS NULL THEN
          v_failures := array_append(v_failures, 'MISSING_CURRENT_RESULT:' || v_test_code);
          CONTINUE;
        END IF;

        IF v_test_code IN ('ABO', 'Rh', 'ABO/Rh') THEN
          IF v_result_status <> 'determined' THEN
            v_failures := array_append(v_failures, 'BLOOD_GROUP_NOT_DETERMINED');
          ELSIF
            (v_test_code <> 'Rh' AND COALESCE(v_result_value->>'abo', '') NOT IN ('A', 'B', 'AB', 'O'))
            OR (v_test_code <> 'ABO' AND COALESCE(v_result_value->>'rh', '') NOT IN ('positive', 'negative'))
          THEN
            v_failures := array_append(v_failures, 'INVALID_BLOOD_GROUP_RESULT');
          END IF;
        ELSIF v_result_status <> 'negative' THEN
          v_failures := array_append(v_failures, 'NON_NEGATIVE_RESULT:' || v_test_code);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM public.lab_result_reviews review
          WHERE review.result_id = v_result_id
            AND review.reviewer_id <> v_performed_by
            AND review.decision = 'confirmed'
        ) THEN
          v_failures := array_append(v_failures, 'UNREVIEWED_RESULT:' || v_test_code);
        END IF;
      END LOOP;

      IF NOT v_has_blood_group THEN
        v_failures := array_append(v_failures, 'BLOOD_GROUP_TEST_MISSING');
      END IF;
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.donations donation
    JOIN public.visits visit ON visit.id = donation.visit_id
    JOIN public.blood_centers center ON center.id = visit.center_id
    JOIN public.center_licenses license ON license.center_id = visit.center_id
    WHERE donation.id = v_unit.donation_id
      AND center.type = 'collection'
      AND center.status = 'active'
      AND license.activity = 'collect'
      AND license.valid_from <= now()
      AND license.valid_to >= now()
  ) THEN
    v_failures := array_append(v_failures, 'COLLECT_LICENSE_INVALID');
  END IF;

  IF v_unit.expiry_at <= now() OR v_unit.expiry_exception THEN
    v_failures := array_append(v_failures, 'UNIT_EXPIRED_OR_EXCEPTION');
  END IF;

  IF v_unit.expiry_policy_version_id IS NOT NULL
    AND v_unit.component_type IS NOT NULL THEN
    SELECT (parameter.value #>> '{}')::integer, donation.collected_at
    INTO v_shelf_life_days, v_collected_at
    FROM public.policy_parameters parameter
    JOIN public.donations donation ON donation.id = v_unit.donation_id
    WHERE parameter.policy_version_id = v_unit.expiry_policy_version_id
      AND parameter.code = 'unit.shelf_life.days'
      AND parameter.applies_to IN (
        v_unit.component_type,
        v_unit.component_type || ':' || COALESCE(donation.anticoagulant_solution, '')
      )
      AND parameter.verification_status = 'verified'
      AND jsonb_typeof(parameter.value) = 'number'
    ORDER BY CASE
      WHEN parameter.applies_to =
        v_unit.component_type || ':' || COALESCE(donation.anticoagulant_solution, '')
      THEN 0
      ELSE 1
    END
    LIMIT 1;

    IF v_shelf_life_days IS NULL OR v_collected_at IS NULL THEN
      v_failures := array_append(v_failures, 'SHELF_LIFE_POLICY_MISSING');
    ELSIF v_unit.expiry_at > v_collected_at + make_interval(days => v_shelf_life_days) THEN
      v_failures := array_append(v_failures, 'EXPIRY_EXCEEDS_POLICY');
    END IF;
  ELSE
    v_failures := array_append(v_failures, 'UNIT_COMPONENT_MISSING');
  END IF;

  IF v_unit.status <> 'quarantined' OR v_unit.expiry_exception OR EXISTS (
    SELECT 1 FROM public.reservation_items item
    WHERE item.unit_id = p_unit_id AND item.active = true
  ) THEN
    v_failures := array_append(v_failures, 'UNIT_NOT_RELEASEABLE');
  END IF;

  SELECT md5(COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'orderId', current_result.order_id,
        'resultId', current_result.result_id,
        'status', current_result.result_status,
        'value', current_result.value
      )
      ORDER BY current_result.order_id
    )::text,
    '[]'
  ))
  INTO v_results_hash
  FROM (
    SELECT DISTINCT ON (result.order_id)
      result.order_id,
      result.id AS result_id,
      result.result_status,
      result.value,
      result.retest_round,
      result.performed_at
    FROM public.lab_results result
    JOIN public.lab_test_orders order_row ON order_row.id = result.order_id
    WHERE order_row.unit_id = p_unit_id
      AND NOT EXISTS (
        SELECT 1 FROM public.lab_results newer
        WHERE newer.supersedes_id = result.id
      )
    ORDER BY result.order_id, result.retest_round DESC, result.performed_at DESC, result.id DESC
  ) current_result;

  IF NOT EXISTS (
    SELECT 1 FROM public.result_approvals approval
    WHERE approval.unit_id = p_unit_id
      AND approval.results_hash = v_results_hash
      AND NOT EXISTS (
        SELECT 1
        FROM public.lab_results result
        JOIN public.lab_test_orders order_row ON order_row.id = result.order_id
        WHERE order_row.unit_id = p_unit_id
          AND result.performed_by = approval.approved_by
          AND NOT EXISTS (
            SELECT 1 FROM public.lab_results newer
            WHERE newer.supersedes_id = result.id
          )
      )
  ) THEN
    v_failures := array_append(v_failures, 'RESULT_APPROVAL_MISSING_OR_STALE');
  END IF;

  IF v_policy_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.release_decisions decision
    WHERE decision.unit_id = p_unit_id
      AND decision.decision = 'release'
      AND decision.policy_version_id = v_policy_id
  ) THEN
    v_failures := array_append(v_failures, 'RELEASE_POLICY_DECISION_MISSING');
  END IF;

  RETURN QUERY SELECT cardinality(v_failures) = 0, v_failures;
END;
$$;

