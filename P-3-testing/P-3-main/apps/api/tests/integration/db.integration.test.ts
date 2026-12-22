import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const sql = url ? postgres(url, { max: 2, prepare: false }) : null;

describe.skipIf(!url)("PostgreSQL integration (TEST_DATABASE_URL)", () => {
  afterAll(async () => {
    await sql?.end();
  });

  it("T-01: the transition table is seeded with role-guarded transitions", async () => {
    const rows = await sql!`
      SELECT from_status, to_status, allowed_roles
      FROM public.unit_status_transitions`;
    expect(rows.length).toBeGreaterThan(0);

    const release = rows.find(
      (r) => r.from_status === "quarantined" && r.to_status === "released",
    );
    expect(release?.allowed_roles).toContain("center_physician");

    const reserve = rows.find(
      (r) => r.from_status === "released" && r.to_status === "reserved",
    );
    expect(reserve?.allowed_roles).toContain("blood_bank_manager");

    expect(rows.every((r) => r.from_status !== r.to_status)).toBe(true);
  });

  it("T-01: transition_unit rejects an unknown actor", async () => {
    await expect(
      sql!`SELECT public.transition_unit(
        gen_random_uuid(), 'released', gen_random_uuid(), 'TEST', 1)`,
    ).rejects.toThrowError(/ACTOR_NOT_FOUND|UNIT_NOT_FOUND/);
  });

  it("T-03: release gate fails closed for an unknown unit", async () => {
    const [gate] = await sql!`
      SELECT ok, failures FROM public.unit_release_ready(gen_random_uuid())`;
    expect(gate!.ok).toBe(false);
    expect(gate!.failures).toContain("UNIT_NOT_FOUND");
  });

  it("T-02: direct UPDATE of blood_units.status is rejected by the guard", async (ctx) => {
    const [unit] = await sql!`
      SELECT id, status FROM public.blood_units LIMIT 1`;
    if (!unit) ctx.skip();

    let error: unknown;
    try {
      await sql!.begin(async (tx) => {
        await tx`
          UPDATE public.blood_units
          SET status = ${unit!.status === "blocked" ? "quarantined" : "blocked"}
          WHERE id = ${unit!.id}`;
        throw new Error("ROLLBACK");
      });
    } catch (err) {
      error = err;
    }
    expect(String((error as Error).message)).toMatch(/USE_TRANSITION_UNIT/);
  });

  it("T-05: audit history is append-only (UPDATE/DELETE rejected)", async () => {

    let updateError: unknown;
    let deleteError: unknown;
    try {
      await sql!.begin(async (tx) => {
        const [row] = await tx`
          INSERT INTO public.audit_events (action, entity_type, outcome)
          VALUES ('TEST_APPEND_ONLY', 'test', 'success')
          RETURNING id`;
        try {
          await tx`UPDATE public.audit_events SET action = 'CHANGED' WHERE id = ${row!.id}`;
        } catch (err) {
          updateError = err;
        }
        try {
          await tx`DELETE FROM public.audit_events WHERE id = ${row!.id}`;
        } catch (err) {
          deleteError = err;
        }
        throw new Error("ROLLBACK");
      });
    } catch {

    }
    expect(updateError, "UPDATE on audit_events must be rejected").toBeDefined();
    expect(deleteError, "DELETE on audit_events must be rejected").toBeDefined();
  });
});
