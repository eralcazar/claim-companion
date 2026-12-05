import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";

// Run against an automatically-created disposable auth account, never a patient.
const url = process.env.SUPABASE_DB_URL;
const userId = process.env.TEST_OCR_USER_ID;
const database = url && userId ? postgres(url, { max: 1, connect_timeout: 15 }) : null;
const suite = database ? describe : describe.skip;

afterAll(async () => { await database?.end(); });

async function withRollback(check: (sql: postgres.ReservedSql) => Promise<void>) {
  if (!database || !userId) throw new Error("Disposable test account required");
  const sql = await database.reserve();
  await sql`BEGIN`;
  try {
    await check(sql);
  } finally {
    await sql`ROLLBACK`;
    sql.release();
  }
}

async function grantMonthlyQuota(sql: postgres.ReservedSql) {
  const [profile] = await sql`SELECT email FROM public.profiles WHERE user_id=${userId}`;
  if (!profile?.email?.startsWith("agent-test+")) throw new Error("Not a disposable account");
  await sql`INSERT INTO public.user_pregrants(email, ocr_pages_per_month)
    VALUES (${profile.email}, 500)`;
}

suite("cuota mensual de documentos preautorizada", () => {
  it("aplica 500 páginas al vincular una cuenta verificada", async () => {
    await withRollback(async (sql) => {
      await grantMonthlyQuota(sql);
      const [quota] = await sql`SELECT subscription_balance, period_end FROM public.ocr_quotas WHERE user_id=${userId}`;
      expect(quota.subscription_balance).toBe(500);
      const [grant] = await sql`SELECT applied_user_id FROM public.user_pregrants WHERE applied_user_id=${userId}`;
      expect(grant.applied_user_id).toBe(userId);
    });
  });

  it("asigna un período mensual UTC en lugar de la vigencia de 100 años del paquete gratuito", async () => {
    await withRollback(async (sql) => {
      await grantMonthlyQuota(sql);
      const [quota] = await sql`SELECT period_start, period_end FROM public.ocr_quotas WHERE user_id=${userId}`;
      const now = new Date();
      expect(new Date(quota.period_start).toISOString()).toBe(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString());
      expect(new Date(quota.period_end).toISOString()).toBe(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString());
    });
  });

});