// Acciones de MILI: herramientas definidas en el servidor.
// - Validan la entrada y el rol de la persona autenticada.
// - Escriben SIEMPRE con la sesión de la persona (las reglas de acceso de la base aplican).
// - Protegen contra duplicados con una clave de idempotencia.
// - Dejan registro de auditoría. El modelo de IA nunca llama a esta función.
import { createClient } from "npm:@supabase/supabase-js@2";
import { isActionKey, validateAction } from "./validate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "No autorizado" }, 401);
    const URL_ = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
    const { data: u, error: uErr } = await userClient.auth.getUser();
    if (uErr || !u?.user) return json({ error: "Sesión inválida" }, 401);
    const uid = u.user.id;
    const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const body = await req.json().catch(() => null);
    if (!body || !isActionKey(body.action)) return json({ error: "Acción desconocida" }, 400);
    const action = body.action;

    const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", uid);
    const roles = (roleRows ?? []).map((r: { role: string }) => r.role);
    const activeRole = typeof body.active_role === "string" && roles.includes(body.active_role) ? body.active_role : null;

    const v = validateAction(action, body.input, { uid, roles, now: new Date() });
    if (!v.ok) return json({ error: v.error, code: "invalid" }, 400);

    // Paso 1: solo vista previa. No se escribe nada.
    if (body.confirm !== true) return json({ preview: v.preview });

    // Paso 2: ejecución confirmada por la persona.
    const key = typeof body.idempotency_key === "string" ? body.idempotency_key.trim() : "";
    if (key.length < 8 || key.length > 80) return json({ error: "Falta la clave de la operación" }, 400);

    const { data: audit, error: auditErr } = await admin
      .from("mili_actions_audit")
      .insert({ user_id: uid, active_role: activeRole, action, idempotency_key: key, input: body.input ?? {}, status: "error", error: "incompleta" })
      .select("id")
      .single();
    if (auditErr) {
      if ((auditErr as { code?: string }).code === "23505") {
        const { data: prev } = await admin.from("mili_actions_audit").select("status, result").eq("user_id", uid).eq("idempotency_key", key).maybeSingle();
        return json({ duplicate: true, status: prev?.status ?? "error", result: prev?.result ?? null });
      }
      throw auditErr;
    }

    const finish = async (status: "ejecutada" | "borrador" | "error", result: unknown, error?: string) => {
      await admin.from("mili_actions_audit").update({ status, result: result ?? null, error: error ?? null }).eq("id", audit.id);
    };
    const denied = async (msg: string, status = 403) => {
      await finish("error", null, msg);
      return json({ error: msg, code: "denied" }, status);
    };

    // Relación autorizada con el paciente: lo atiendo en una cita o tengo acceso otorgado.
    const related = async (pid: string): Promise<boolean> => {
      if (pid === uid) return true;
      const { data: acc } = await userClient.rpc("has_patient_access", { _personnel: uid, _patient: pid });
      if (acc === true) return true;
      const { data: rel } = await userClient.from("appointments").select("id").eq("doctor_id", uid).eq("user_id", pid).limit(1);
      return !!rel?.length;
    };

    const d = v.data as Record<string, any>;
    if (action === "agendar_cita") {
      if (!(await related(d.user_id))) return denied("No tienes relación con ese paciente.");
      const { data, error } = await userClient.from("appointments").insert(d).select("id, appointment_date").single();
      if (error) return denied("No se pudo agendar: no tienes permiso para esa cita.");
      const result = { id: data.id, to: "/agenda", summary: v.preview.lines };
      await finish("ejecutada", result);
      return json({ status: "ejecutada", result });
    }

    if (action === "registrar_signos") {
      if (!(await related(d.row.patient_id))) return denied("No tienes acceso a ese paciente.");
      const { data, error } = await userClient.from(d.table).insert({ ...d.row, created_by: uid }).select("id").single();
      if (error) return denied("No se pudo registrar: no tienes acceso a ese paciente.");
      const to = d.table === "blood_pressure_readings" ? "/presion" : d.table === "glucose_readings" ? "/glucosa" : "/temperatura";
      const result = { id: data.id, to, summary: v.preview.lines };
      await finish("ejecutada", result);
      return json({ status: "ejecutada", result });
    }

    if (action === "borrador_receta") {
      // Solo se prepara el borrador si la persona ya puede ver a ese paciente.
      if (!(await related(d.draft.patient_id))) return denied("No tienes relación con ese paciente.");
      const result = { draft: d.draft, to: "/recetas", summary: v.preview.lines };
      await finish("borrador", result);
      return json({ status: "borrador", result });
    }

    // borrador_informe_metlife
    const { data: claim } = await userClient.from("claims").select("id, policy_id").eq("id", d.claim_id).maybeSingle();
    if (!claim) return denied("No tienes acceso a esa solicitud.");
    const { data: pol } = await userClient.from("insurance_policies").select("company").eq("id", claim.policy_id).maybeSingle();
    if (!pol || !/metlife/i.test(pol.company ?? "")) return denied("Esa solicitud no es de MetLife.", 400);
    const result = { claim_id: claim.id, to: `/reclamos/editar/${claim.id}`, summary: v.preview.lines };
    await finish("borrador", result);
    return json({ status: "borrador", result });
  } catch (e) {
    console.error("mili-actions error", e);
    return json({ error: "No se pudo completar la acción" }, 500);
  }
});
