import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { MiliRole } from "@/lib/mili/roleConfig";

/** Tarjeta de la pestaña Hoy. urgency: 3 = atender ya, 2 = hoy, 1 = informativa. */
export type MiliCard = { id: string; title: string; detail?: string; urgency: 1 | 2 | 3; actionLabel: string; to: string };
/** Renglón de la pestaña Pendientes. */
export type MiliPending = { id: string; title: string; estado: string; falta: string; quien: string; to: string };
/** Renglón de la cuarta pestaña (según el rol). */
export type MiliRow = { id: string; title: string; subtitle?: string; to: string };
export type MiliRoleData = { hoy: MiliCard[]; pendientes: MiliPending[]; lista: MiliRow[] };

const db = supabase as any;
const HOUR = 3600_000;
const iso = (d: Date) => d.toISOString();
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const dayEnd = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d; };
const fmtDT = (s: string) => new Date(s).toLocaleString("es-MX", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const fmtT = (s: string) => new Date(s).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
const fmtD = (s: string) => new Date(s.length === 10 ? `${s}T12:00:00` : s).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
const rows = <T = any>(r: { data: T[] | null; error: unknown }): T[] => (r.error ? [] : r.data ?? []);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

async function namesFor(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (!unique.length) return map;
  // Nombres de pacientes con relación autorizada (el servidor solo devuelve el nombre).
  const [related, own] = await Promise.all([
    db.rpc("mili_related_patient_names"),
    db.from("profiles").select("user_id, full_name, first_name, paternal_surname").in("user_id", unique),
  ]);
  for (const p of related.data ?? []) if (unique.includes(p.user_id)) map.set(p.user_id, p.display_name);
  for (const p of own.data ?? []) {
    map.set(p.user_id, p.full_name?.trim() || [p.first_name, p.paternal_surname].filter(Boolean).join(" ") || "Paciente");
  }
  return map;
}

/** Pacientes con relación autorizada: citas atendidas por mí o acceso otorgado. */
async function myPatients(uid: string): Promise<MiliRow[]> {
  const [appts, pers] = await Promise.all([
    db.from("appointments").select("user_id").eq("doctor_id", uid).limit(500),
    db.from("patient_personnel").select("patient_id").eq("personnel_id", uid).limit(500),
  ]);
  const ids = [...rows(appts).map((a: any) => a.user_id), ...rows(pers).map((p: any) => p.patient_id)].filter((id) => id !== uid);
  const names = await namesFor(ids);
  return Array.from(new Set(ids))
    .map((id) => ({ id, title: names.get(id) ?? "Paciente", subtitle: "Abrir expediente", to: `/personal/paciente/${id}` }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

async function todaysAgenda(uid: string): Promise<MiliCard[]> {
  const r = await db.from("appointments").select("id, user_id, appointment_date, appointment_type, is_telemedicine")
    .eq("doctor_id", uid).gte("appointment_date", iso(dayStart())).lte("appointment_date", iso(dayEnd())).order("appointment_date");
  const list = rows(r);
  const names = await namesFor(list.map((a: any) => a.user_id));
  const now = Date.now();
  return list.map((a: any) => ({
    id: `appt-${a.id}`,
    title: `${fmtT(a.appointment_date)} · ${names.get(a.user_id) ?? "Paciente"}`,
    detail: a.is_telemedicine ? "Videoconsulta" : `Cita de ${a.appointment_type}`,
    urgency: Math.abs(new Date(a.appointment_date).getTime() - now) < HOUR ? 3 : 2,
    actionLabel: "Abrir consulta",
    to: `/consultorio/${a.id}`,
  }));
}

async function reviewCard(): Promise<MiliCard[]> {
  const r = await db.from("blood_pressure_readings").select("id", { count: "exact", head: true }).eq("requires_review", true).is("reviewed_at", null);
  const n = r.error ? 0 : r.count ?? 0;
  return n ? [{ id: "bp-review", title: plural(n, "medición por revisar", "mediciones por revisar"), detail: "Presión arterial fuera de rango", urgency: 3, actionLabel: "Revisar", to: "/presion" }] : [];
}

async function claimsWithoutReport(uid: string): Promise<any[]> {
  const appts = rows(await db.from("appointments").select("user_id").eq("doctor_id", uid).limit(500));
  const pids = Array.from(new Set(appts.map((a: any) => a.user_id)));
  if (!pids.length) return [];
  const claims = rows(await db.from("claims").select("id, user_id, diagnosis, incident_date, status").in("user_id", pids).order("incident_date", { ascending: false }).limit(100));
  if (!claims.length) return [];
  const docs = rows(await db.from("claim_documents").select("claim_id").in("claim_id", claims.map((c: any) => c.id)).eq("tipo_documento", "informe_medico"));
  const done = new Set(docs.map((d: any) => d.claim_id));
  return claims.filter((c: any) => !done.has(c.id));
}

async function labOrders(): Promise<any[]> {
  const list = rows(await db.from("estudios_solicitados").select("id, patient_id, tipo_estudio, descripcion, estado, prioridad, created_at")
    .in("estado", ["solicitado", "en_proceso"]).order("created_at", { ascending: false }).limit(100));
  const names = await namesFor(list.map((e: any) => e.patient_id));
  return list.map((e: any) => ({ ...e, patient: names.get(e.patient_id) ?? "Paciente" }));
}

const LOADERS: Record<MiliRole, (uid: string) => Promise<MiliRoleData>> = {
  paciente: async (uid) => {
    const now = new Date();
    const [sched, appts, estudios, claims, visits, bp, glu, temp, hr, meds] = await Promise.all([
      db.from("medication_schedule").select("id, next_dose_at, medications(name, dosage)").eq("user_id", uid).eq("active", true).lte("next_dose_at", iso(new Date(now.getTime() + 24 * HOUR))).order("next_dose_at").limit(10),
      db.from("appointments").select("id, appointment_date, appointment_type, doctor_name_manual").eq("user_id", uid).gte("appointment_date", iso(now)).lte("appointment_date", iso(new Date(now.getTime() + 7 * 24 * HOUR))).order("appointment_date").limit(10),
      db.from("estudios_solicitados").select("id, tipo_estudio, descripcion, estado, created_at").eq("patient_id", uid).in("estado", ["solicitado", "en_proceso"]).limit(20),
      db.from("claims").select("id, diagnosis, status, created_at").eq("user_id", uid).in("status", ["pendiente", "en_revision"]).limit(20),
      db.from("home_visit_requests").select("id, motivo, estado, created_at").eq("patient_id", uid).in("estado", ["pendiente", "aceptada", "en_camino"]).limit(10),
      db.from("blood_pressure_readings").select("systolic, diastolic, taken_at").eq("patient_id", uid).order("taken_at", { ascending: false }).limit(1),
      db.from("glucose_readings").select("glucose_mgdl, taken_at").eq("patient_id", uid).order("taken_at", { ascending: false }).limit(1),
      db.from("temperature_readings").select("temperature_c, taken_at").eq("patient_id", uid).order("taken_at", { ascending: false }).limit(1),
      db.from("heart_rate_readings").select("bpm, measured_at").eq("patient_id", uid).order("measured_at", { ascending: false }).limit(1),
      db.from("medications").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("active", true),
    ]);
    const hoy: MiliCard[] = [];
    for (const s of rows(sched)) {
      const late = new Date(s.next_dose_at).getTime() < now.getTime();
      hoy.push({ id: `dose-${s.id}`, title: `${late ? "Toma atrasada" : "Próxima toma"}: ${s.medications?.name ?? "medicamento"}`, detail: `${s.medications?.dosage ? `${s.medications.dosage} · ` : ""}${fmtDT(s.next_dose_at)}`, urgency: late ? 3 : 2, actionLabel: "Ver medicamentos", to: "/medicamentos" });
    }
    for (const a of rows(appts)) {
      const soon = new Date(a.appointment_date).getTime() - now.getTime() < 24 * HOUR;
      hoy.push({ id: `appt-${a.id}`, title: `Cita: ${fmtDT(a.appointment_date)}`, detail: a.doctor_name_manual || `Cita de ${a.appointment_type}`, urgency: soon ? 2 : 1, actionLabel: "Ver agenda", to: "/agenda" });
    }
    const est = rows(estudios);
    if (est.length) hoy.push({ id: "estudios", title: plural(est.length, "estudio pendiente", "estudios pendientes"), detail: est.map((e: any) => e.tipo_estudio || e.descripcion).filter(Boolean).slice(0, 3).join(", "), urgency: 1, actionLabel: "Ver estudios", to: "/estudios" });
    const cl = rows(claims);
    if (cl.length) hoy.push({ id: "claims", title: plural(cl.length, "trámite de seguro en curso", "trámites de seguro en curso"), detail: cl[0].diagnosis, urgency: 1, actionLabel: "Ver solicitudes", to: "/reclamos" });
    const pendientes: MiliPending[] = [
      ...est.map((e: any) => ({ id: `e-${e.id}`, title: `Estudio: ${e.tipo_estudio || e.descripcion || "sin nombre"}`, estado: e.estado === "en_proceso" ? "En proceso" : "Solicitado", falta: e.estado === "en_proceso" ? "Resultado" : "Acudir al laboratorio", quien: e.estado === "en_proceso" ? "Laboratorio" : "Tú", to: "/estudios" })),
      ...cl.map((c: any) => ({ id: `c-${c.id}`, title: `Solicitud de seguro: ${c.diagnosis}`, estado: c.status === "en_revision" ? "En revisión" : "Pendiente", falta: c.status === "en_revision" ? "Respuesta de la aseguradora" : "Completar y enviar", quien: c.status === "en_revision" ? "Aseguradora" : "Tú", to: `/reclamos/editar/${c.id}` })),
      ...rows(visits).map((v: any) => ({ id: `v-${v.id}`, title: `Médico a domicilio: ${v.motivo}`, estado: v.estado === "pendiente" ? "Pendiente" : v.estado === "aceptada" ? "Aceptada" : "En camino", falta: v.estado === "pendiente" ? "Que un médico acepte" : "La visita", quien: "Médico", to: "/domicilio" })),
    ];
    const lista: MiliRow[] = [];
    const b = rows(bp)[0]; const g = rows(glu)[0]; const t = rows(temp)[0]; const h = rows(hr)[0];
    lista.push({ id: "bp", title: b ? `Presión: ${b.systolic}/${b.diastolic} mmHg` : "Presión arterial: sin registros", subtitle: b ? fmtDT(b.taken_at) : "Registra tu primera medición", to: "/presion" });
    lista.push({ id: "glu", title: g ? `Glucosa: ${g.glucose_mgdl} mg/dL` : "Glucosa: sin registros", subtitle: g ? fmtDT(g.taken_at) : undefined, to: "/glucosa" });
    lista.push({ id: "temp", title: t ? `Temperatura: ${t.temperature_c} °C` : "Temperatura: sin registros", subtitle: t ? fmtDT(t.taken_at) : undefined, to: "/temperatura" });
    lista.push({ id: "hr", title: h ? `Frecuencia cardíaca: ${h.bpm} lpm` : "Frecuencia cardíaca: sin registros", subtitle: h ? fmtDT(h.measured_at) : undefined, to: "/frecuencia-cardiaca" });
    lista.push({ id: "meds", title: plural(meds.error ? 0 : meds.count ?? 0, "medicamento activo", "medicamentos activos"), to: "/medicamentos" });
    lista.push({ id: "exp", title: "Expediente digital", subtitle: "Consultas, recetas y estudios", to: "/expediente" });
    lista.push({ id: "hist", title: "Historial de salud", to: "/historial-salud" });
    return { hoy, pendientes, lista };
  },

  medico: async (uid) => {
    const [agenda, review, sinInforme, resultados, visits, enCurso, lista] = await Promise.all([
      todaysAgenda(uid), reviewCard(), claimsWithoutReport(uid),
      db.from("estudios_solicitados").select("id, patient_id, tipo_estudio, descripcion, updated_at").eq("doctor_id", uid).eq("estado", "completado").gte("updated_at", iso(new Date(Date.now() - 14 * 24 * HOUR))).limit(20),
      db.from("home_visit_requests").select("id, motivo, urgencia").or(`doctor_id.eq.${uid},requested_doctor_id.eq.${uid}`).eq("estado", "pendiente").limit(10),
      db.from("estudios_solicitados").select("id, patient_id, tipo_estudio, descripcion, estado").eq("doctor_id", uid).in("estado", ["solicitado", "en_proceso"]).limit(30),
      myPatients(uid),
    ]);
    const hoy: MiliCard[] = [...agenda, ...review];
    const res = rows(resultados);
    if (res.length) hoy.push({ id: "resultados", title: plural(res.length, "resultado por revisar", "resultados por revisar"), detail: "Estudios completados en los últimos 14 días", urgency: 2, actionLabel: "Ver resultados", to: "/estudios" });
    if (sinInforme.length) hoy.push({ id: "informes", title: plural(sinInforme.length, "informe médico incompleto", "informes médicos incompletos"), detail: "Solicitudes de tus pacientes sin informe", urgency: 2, actionLabel: "Ver solicitudes", to: "/medico/reclamos-sin-informe" });
    for (const v of rows(visits)) hoy.push({ id: `visit-${v.id}`, title: `Visita a domicilio por aceptar`, detail: v.motivo, urgency: v.urgencia === "urgente" ? 3 : 2, actionLabel: "Responder", to: "/domicilio" });
    const names = await namesFor(rows(enCurso).map((e: any) => e.patient_id).concat(sinInforme.map((c: any) => c.user_id)));
    const pendientes: MiliPending[] = [
      ...sinInforme.map((c: any) => ({ id: `c-${c.id}`, title: `Informe médico: ${names.get(c.user_id) ?? "Paciente"}`, estado: "Sin informe", falta: "Llenar y firmar el informe", quien: "Tú", to: "/medico/reclamos-sin-informe" })),
      ...rows(enCurso).map((e: any) => ({ id: `e-${e.id}`, title: `Estudio de ${names.get(e.patient_id) ?? "paciente"}: ${e.tipo_estudio || e.descripcion || ""}`, estado: e.estado === "en_proceso" ? "En proceso" : "Solicitado", falta: "Resultado", quien: e.estado === "en_proceso" ? "Laboratorio" : "Paciente", to: "/estudios" })),
      ...rows(visits).map((v: any) => ({ id: `v-${v.id}`, title: `Visita a domicilio: ${v.motivo}`, estado: "Pendiente", falta: "Aceptar o rechazar", quien: "Tú", to: "/domicilio" })),
    ];
    return { hoy, pendientes, lista };
  },

  enfermero: async (uid) => {
    const [lista, review, sessions] = await Promise.all([
      myPatients(uid), reviewCard(),
      db.from("procedure_sessions").select("id, patient_id, scheduled_at, status").gte("scheduled_at", iso(dayStart())).lte("scheduled_at", iso(dayEnd())).eq("status", "programada").order("scheduled_at").limit(30),
    ]);
    const ses = rows(sessions);
    const names = await namesFor(ses.map((s: any) => s.patient_id));
    const hoy: MiliCard[] = [...review];
    for (const s of ses) hoy.push({ id: `ses-${s.id}`, title: `${fmtT(s.scheduled_at)} · Procedimiento de ${names.get(s.patient_id) ?? "paciente"}`, urgency: 2, actionLabel: "Anotar sesión", to: "/procedimientos" });
    if (lista.length) hoy.push({ id: "asignados", title: plural(lista.length, "paciente asignado", "pacientes asignados"), urgency: 1, actionLabel: "Ver pacientes", to: "/enfermeria" });
    const pendientes = ses.map((s: any) => ({ id: `s-${s.id}`, title: `Procedimiento de ${names.get(s.patient_id) ?? "paciente"}`, estado: "Programado", falta: "Registrar la sesión", quien: "Tú", to: "/procedimientos" }));
    return { hoy, pendientes, lista };
  },

  nutricionista: async (uid) => {
    const [agenda, plans, base] = await Promise.all([
      todaysAgenda(uid),
      db.from("nutrition_meal_plans").select("id, patient_id, titulo, fecha_fin, activo").eq("professional_id", uid).eq("activo", true).limit(100),
      myPatients(uid),
    ]);
    const pl = rows(plans);
    const names = await namesFor(pl.map((p: any) => p.patient_id));
    const limit = Date.now() + 7 * 24 * HOUR;
    const expiring = pl.filter((p: any) => p.fecha_fin && new Date(`${p.fecha_fin}T23:59:59`).getTime() <= limit);
    const hoy: MiliCard[] = [...agenda.map((c) => ({ ...c, actionLabel: "Ver agenda", to: "/agenda" }))];
    for (const p of expiring) hoy.push({ id: `plan-${p.id}`, title: `Plan por vencer: ${names.get(p.patient_id) ?? "paciente"}`, detail: `${p.titulo ?? "Plan"} · termina ${fmtD(p.fecha_fin)}`, urgency: 2, actionLabel: "Renovar plan", to: "/nutricion" });
    const pendientes = expiring.map((p: any) => ({ id: `p-${p.id}`, title: `Plan de ${names.get(p.patient_id) ?? "paciente"}`, estado: "Por vencer", falta: "Renovar o cerrar el plan", quien: "Tú", to: "/nutricion" }));
    const seen = new Set(base.map((b) => b.id));
    const lista = [...base, ...pl.filter((p: any) => !seen.has(p.patient_id)).map((p: any) => ({ id: p.patient_id, title: names.get(p.patient_id) ?? "Paciente", subtitle: p.titulo ?? "Plan activo", to: "/nutricion" }))];
    return { hoy, pendientes, lista };
  },

  odontologo: async (uid) => {
    const [agenda, odo, lista] = await Promise.all([
      todaysAgenda(uid),
      db.from("odontograma_states").select("patient_id, estado").eq("created_by", uid).eq("vigente", true).neq("estado", "sano").limit(500),
      myPatients(uid),
    ]);
    const open = rows(odo);
    const byPatient = new Map<string, number>();
    for (const o of open) byPatient.set(o.patient_id, (byPatient.get(o.patient_id) ?? 0) + 1);
    const names = await namesFor(Array.from(byPatient.keys()));
    const hoy: MiliCard[] = [...agenda];
    if (byPatient.size) hoy.push({ id: "trat", title: plural(byPatient.size, "paciente con tratamiento abierto", "pacientes con tratamiento abierto"), detail: "Piezas con hallazgos vigentes en el odontograma", urgency: 1, actionLabel: "Abrir odontograma", to: "/odontograma" });
    const pendientes = Array.from(byPatient.entries()).map(([pid, n]) => ({ id: `o-${pid}`, title: `Tratamiento de ${names.get(pid) ?? "paciente"}`, estado: plural(n, "pieza abierta", "piezas abiertas"), falta: "Continuar el tratamiento", quien: "Tú", to: "/odontograma" }));
    return { hoy, pendientes, lista };
  },

  laboratorio: async () => {
    const orders = await labOrders();
    const urgent = orders.filter((o) => o.prioridad === "urgente");
    const proc = orders.filter((o) => o.estado === "en_proceso");
    const sol = orders.filter((o) => o.estado === "solicitado");
    const hoy: MiliCard[] = [];
    if (urgent.length) hoy.push({ id: "urg", title: plural(urgent.length, "orden urgente", "órdenes urgentes"), detail: urgent.slice(0, 3).map((o) => o.patient).join(", "), urgency: 3, actionLabel: "Atender", to: "/laboratorio" });
    if (proc.length) hoy.push({ id: "proc", title: plural(proc.length, "resultado por subir", "resultados por subir"), urgency: 2, actionLabel: "Subir resultado", to: "/laboratorio" });
    if (sol.length) hoy.push({ id: "sol", title: plural(sol.length, "orden pendiente", "órdenes pendientes"), urgency: 2, actionLabel: "Ver órdenes", to: "/laboratorio" });
    const toRow = (o: any): MiliRow => ({ id: o.id, title: `${o.tipo_estudio || o.descripcion || "Estudio"} · ${o.patient}`, subtitle: `${o.estado === "en_proceso" ? "En proceso" : "Solicitado"}${o.prioridad === "urgente" ? " · Urgente" : ""}`, to: "/laboratorio" });
    const pendientes = orders.map((o) => ({ id: o.id, title: `${o.tipo_estudio || o.descripcion || "Estudio"} · ${o.patient}`, estado: o.estado === "en_proceso" ? "En proceso" : "Solicitado", falta: o.estado === "en_proceso" ? "Subir el resultado" : "Tomar la muestra", quien: "Laboratorio", to: "/laboratorio" }));
    return { hoy, pendientes, lista: orders.map(toRow) };
  },

  flebotomista: async () => {
    const [orders, appts] = await Promise.all([
      labOrders(),
      db.from("appointments").select("id, user_id, appointment_date, address").eq("appointment_type", "estudio").gte("appointment_date", iso(dayStart())).lte("appointment_date", iso(dayEnd())).order("appointment_date").limit(50),
    ]);
    const ap = rows(appts);
    const names = await namesFor(ap.map((a: any) => a.user_id));
    const sol = orders.filter((o) => o.estado === "solicitado");
    const hoy: MiliCard[] = ap.map((a: any) => ({ id: `a-${a.id}`, title: `${fmtT(a.appointment_date)} · Toma de ${names.get(a.user_id) ?? "paciente"}`, detail: a.address || undefined, urgency: 2 as const, actionLabel: "Ver toma", to: "/laboratorio" }));
    if (sol.length) hoy.push({ id: "sol", title: plural(sol.length, "toma por realizar", "tomas por realizar"), urgency: 2, actionLabel: "Marcar toma realizada", to: "/laboratorio" });
    const lista = sol.map((o) => ({ id: o.id, title: `${o.tipo_estudio || o.descripcion || "Estudio"} · ${o.patient}`, subtitle: o.prioridad === "urgente" ? "Urgente" : "Solicitado", to: "/laboratorio" }));
    const pendientes = sol.map((o) => ({ id: o.id, title: `${o.tipo_estudio || o.descripcion || "Estudio"} · ${o.patient}`, estado: "Solicitado", falta: "Tomar la muestra", quien: "Tú", to: "/laboratorio" }));
    return { hoy, pendientes, lista };
  },

  farmacia: (uid) => pharmacyCounter(uid),
  farmaceutico: (uid) => pharmacyCounter(uid),

  admin_farmacia: async () => {
    const [orders, purchases, prices, inv] = await Promise.all([
      db.from("pharmacy_orders").select("total_centavos").gte("paid_at", iso(dayStart())).limit(1000),
      db.from("pharmacy_purchases").select("id, folio, supplier_nombre, total_centavos, fecha").is("aplicada_at", null).order("fecha", { ascending: false }).limit(30),
      db.from("pharmacy_price_change_requests").select("id, razon, precio_actual_centavos, precio_propuesto_centavos").eq("estado", "pendiente").limit(50),
      db.from("pharmacy_inventory").select("catalog_id, stock_actual, stock_minimo").limit(2000),
    ]);
    const money = (c: number) => (c / 100).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
    const sales = rows(orders); const pur = rows(purchases); const pr = rows(prices);
    const low = rows(inv).filter((i: any) => i.stock_actual <= i.stock_minimo).length;
    const total = sales.reduce((s: number, o: any) => s + (o.total_centavos ?? 0), 0);
    const hoy: MiliCard[] = [];
    if (pr.length) hoy.push({ id: "precios", title: plural(pr.length, "precio por aprobar", "precios por aprobar"), urgency: 3, actionLabel: "Revisar precios", to: "/farmacia/precios" });
    if (pur.length) hoy.push({ id: "compras", title: plural(pur.length, "compra sin aplicar", "compras sin aplicar"), detail: pur[0].supplier_nombre, urgency: 2, actionLabel: "Ver compras", to: "/farmacia/compras" });
    if (low) hoy.push({ id: "low", title: plural(low, "producto con existencia baja", "productos con existencia baja"), urgency: 2, actionLabel: "Revisar inventario", to: "/farmacia/inventario" });
    hoy.push({ id: "ventas", title: `Ventas de hoy: ${money(total)}`, detail: plural(sales.length, "venta cobrada", "ventas cobradas"), urgency: 1, actionLabel: "Ver farmacia", to: "/farmacia" });
    const pendientes: MiliPending[] = [
      ...pr.map((p: any) => ({ id: `p-${p.id}`, title: `Cambio de precio: ${money(p.precio_actual_centavos)} → ${money(p.precio_propuesto_centavos)}`, estado: "Pendiente", falta: "Aprobar o rechazar", quien: "Tú", to: "/farmacia/precios" })),
      ...pur.map((c: any) => ({ id: `c-${c.id}`, title: `Compra ${c.folio ?? ""} · ${c.supplier_nombre}`, estado: "Sin aplicar", falta: "Aplicar al inventario", quien: "Tú", to: "/farmacia/compras" })),
    ];
    const lista: MiliRow[] = [
      { id: "ventas", title: `Ventas de hoy: ${money(total)}`, subtitle: plural(sales.length, "venta", "ventas"), to: "/farmacia" },
      { id: "compras", title: "Compras", subtitle: plural(pur.length, "sin aplicar", "sin aplicar"), to: "/farmacia/compras" },
      { id: "precios", title: "Precios", subtitle: plural(pr.length, "solicitud pendiente", "solicitudes pendientes"), to: "/farmacia/precios" },
      { id: "inv", title: "Inventario", subtitle: plural(low, "producto bajo", "productos bajos"), to: "/farmacia/inventario" },
      { id: "cxc", title: "Clientes y cuentas por cobrar", to: "/farmacia/clientes" },
    ];
    return { hoy, pendientes, lista };
  },

  broker: async (uid) => {
    const [claims, policies, bp] = await Promise.all([
      db.from("claims").select("id, user_id, diagnosis, status, updated_at").in("status", ["pendiente", "en_revision"]).neq("user_id", uid).order("updated_at").limit(100),
      db.from("insurance_policies").select("id, user_id, company, policy_number, end_date").eq("status", "activa").neq("user_id", uid).not("end_date", "is", null).lte("end_date", new Date(Date.now() + 30 * 24 * HOUR).toISOString().slice(0, 10)).limit(50),
      db.from("broker_patients").select("patient_id").eq("broker_id", uid).limit(500),
    ]);
    const cl = rows(claims); const pol = rows(policies);
    const ids = rows(bp).map((b: any) => b.patient_id);
    const docs = cl.length ? rows(await db.from("claim_documents").select("claim_id").in("claim_id", cl.map((c: any) => c.id))) : [];
    const withDocs = new Set(docs.map((d: any) => d.claim_id));
    const names = await namesFor([...ids, ...cl.map((c: any) => c.user_id), ...pol.map((p: any) => p.user_id)]);
    const stale = cl.filter((c: any) => Date.now() - new Date(c.updated_at).getTime() > 7 * 24 * HOUR);
    const noDocs = cl.filter((c: any) => !withDocs.has(c.id));
    const hoy: MiliCard[] = [];
    if (stale.length) hoy.push({ id: "stale", title: plural(stale.length, "trámite detenido", "trámites detenidos"), detail: "Sin movimiento en más de 7 días", urgency: 3, actionLabel: "Revisar", to: "/broker" });
    if (noDocs.length) hoy.push({ id: "docs", title: plural(noDocs.length, "trámite sin documentos", "trámites sin documentos"), urgency: 2, actionLabel: "Pedir documento", to: "/broker" });
    for (const p of pol) hoy.push({ id: `pol-${p.id}`, title: `Póliza por vencer: ${names.get(p.user_id) ?? "asegurado"}`, detail: `${p.company ?? ""} ${p.policy_number} · vence ${fmtD(p.end_date)}`, urgency: 2, actionLabel: "Ver pólizas", to: "/polizas" });
    const pendientes = cl.map((c: any) => ({ id: c.id, title: `${names.get(c.user_id) ?? "Asegurado"}: ${c.diagnosis}`, estado: c.status === "en_revision" ? "En revisión" : "Pendiente", falta: !withDocs.has(c.id) ? "Documentos" : c.status === "en_revision" ? "Respuesta de la aseguradora" : "Enviar a la aseguradora", quien: !withDocs.has(c.id) ? "Asegurado" : c.status === "en_revision" ? "Aseguradora" : "Tú", to: `/reclamos/editar/${c.id}` }));
    const lista = Array.from(new Set(ids)).map((id: any) => ({ id, title: names.get(id) ?? "Asegurado", subtitle: "Ver en el panel", to: "/broker" }));
    return { hoy, pendientes, lista };
  },

  admin: async () => {
    const [altas, tests, errs, usage, users] = await Promise.all([
      db.from("professional_profiles").select("id, display_name").not("enviado_revision_at", "is", null).is("revisado_at", null).limit(50),
      db.from("device_test_requests").select("id, device_name").eq("status", "pending").limit(50),
      db.from("ble_connection_errors").select("id", { count: "exact", head: true }).gte("created_at", iso(new Date(Date.now() - 24 * HOUR))),
      db.from("ai_token_usage_log").select("total_tokens").gte("created_at", iso(dayStart())).limit(2000),
      db.from("profiles").select("id", { count: "exact", head: true }),
    ]);
    const al = rows(altas); const te = rows(tests);
    const nErr = errs.error ? 0 : errs.count ?? 0;
    const tokens = rows(usage).reduce((s: number, u: any) => s + (u.total_tokens ?? 0), 0);
    const hoy: MiliCard[] = [];
    if (al.length) hoy.push({ id: "altas", title: plural(al.length, "alta por aprobar", "altas por aprobar"), detail: al.slice(0, 3).map((a: any) => a.display_name).join(", "), urgency: 3, actionLabel: "Revisar", to: "/admin/marketplace" });
    if (nErr) hoy.push({ id: "errs", title: plural(nErr, "error de conexión de dispositivos", "errores de conexión de dispositivos"), detail: "Últimas 24 horas", urgency: 2, actionLabel: "Ver dispositivos", to: "/admin/ble-devices" });
    if (te.length) hoy.push({ id: "tests", title: plural(te.length, "prueba de dispositivo solicitada", "pruebas de dispositivo solicitadas"), urgency: 2, actionLabel: "Atender", to: "/admin/device-test-requests" });
    hoy.push({ id: "ia", title: `Consumo de IA hoy: ${tokens.toLocaleString("es-MX")} tokens`, urgency: 1, actionLabel: "Ver consumo", to: "/admin/kari-uso" });
    const pendientes: MiliPending[] = [
      ...al.map((a: any) => ({ id: `a-${a.id}`, title: `Alta de ${a.display_name}`, estado: "En revisión", falta: "Aprobar o rechazar", quien: "Tú", to: "/admin/marketplace" })),
      ...te.map((t: any) => ({ id: `t-${t.id}`, title: `Prueba de ${t.device_name}`, estado: "Pendiente", falta: "Responder la solicitud", quien: "Tú", to: "/admin/device-test-requests" })),
    ];
    const lista: MiliRow[] = [
      { id: "users", title: "Usuarios", subtitle: plural(users.error ? 0 : users.count ?? 0, "cuenta", "cuentas"), to: "/admin/usuarios" },
      { id: "access", title: "Perfiles de acceso", to: "/admin/perfiles-acceso" },
      { id: "plans", title: "Paquetes y planes", to: "/admin/planes" },
      { id: "ia", title: "Uso de MILI", subtitle: `${tokens.toLocaleString("es-MX")} tokens hoy`, to: "/admin/kari-uso" },
      { id: "integ", title: "Integridad del expediente", to: "/admin/integridad" },
      { id: "formats", title: "Gestor de formatos", to: "/admin/gestor-archivos" },
    ];
    return { hoy, pendientes, lista };
  },
};

async function pharmacyCounter(_uid: string): Promise<MiliRoleData> {
  const [orders, lots, inv] = await Promise.all([
    db.from("pharmacy_orders").select("id, folio, cliente_nombre, receta_id, paid_at").eq("status", "pagada").order("paid_at").limit(50),
    db.from("pharmacy_lots").select("id, lote, caducidad, cantidad_actual").gt("cantidad_actual", 0).lte("caducidad", new Date(Date.now() + 60 * 24 * HOUR).toISOString().slice(0, 10)).order("caducidad").limit(50),
    db.from("pharmacy_inventory").select("catalog_id, stock_actual, stock_minimo").limit(2000),
  ]);
  const or = rows(orders); const lo = rows(lots);
  const low = rows(inv).filter((i: any) => i.stock_actual <= i.stock_minimo).length;
  const hoy: MiliCard[] = [];
  if (or.length) hoy.push({ id: "surtir", title: plural(or.length, "pedido por surtir", "pedidos por surtir"), detail: or.filter((o: any) => o.receta_id).length ? "Incluye pedidos con receta" : undefined, urgency: 3, actionLabel: "Surtir", to: "/farmacia" });
  if (lo.length) hoy.push({ id: "cad", title: plural(lo.length, "lote por caducar", "lotes por caducar"), detail: `El más próximo vence ${fmtD(lo[0].caducidad)}`, urgency: 2, actionLabel: "Ver inventario", to: "/farmacia/inventario" });
  if (low) hoy.push({ id: "low", title: plural(low, "producto con existencia baja", "productos con existencia baja"), urgency: 2, actionLabel: "Revisar inventario", to: "/farmacia/inventario" });
  const pendientes = or.map((o: any) => ({ id: o.id, title: `Pedido ${o.folio ?? ""} ${o.cliente_nombre ?? ""}`.trim(), estado: "Pagado", falta: "Surtir y entregar", quien: "Farmacia", to: "/farmacia" }));
  const lista: MiliRow[] = [
    { id: "pos", title: "Punto de venta", subtitle: "Abrir caja y vender", to: "/pos" },
    { id: "surtir", title: "Pedidos y recetas por surtir", subtitle: plural(or.length, "pedido", "pedidos"), to: "/farmacia" },
    { id: "inv", title: "Inventario y lotes", subtitle: plural(lo.length, "lote por caducar", "lotes por caducar"), to: "/farmacia/inventario" },
  ];
  return { hoy, pendientes, lista };
}

export function useMiliMemory() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["mili_memory", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db.from("mili_memory").select("key, value, updated_at").eq("user_id", user!.id);
      if (error) throw error;
      const map: Record<string, string> = {};
      for (const r of data ?? []) map[r.key] = r.value;
      return map;
    },
  });
}

export function useMiliRoleData(role: MiliRole) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["mili_role_data", role, user?.id],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const data = await LOADERS[role](user!.id);
      data.hoy.sort((a, b) => b.urgency - a.urgency);
      return data;
    },
  });
}

/** Solicitudes de pacientes del médico que aún no tienen informe (para el borrador de informe). */
export function useMiliClaimsWithoutReport(enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["mili_claims_without_report", user?.id],
    enabled: !!user && enabled,
    queryFn: async () => {
      // Solo solicitudes que la persona ya puede ver, con póliza MetLife y sin informe cargado.
      const claims = rows(await db.from("claims").select("id, user_id, diagnosis, policy_id").order("created_at", { ascending: false }).limit(100));
      if (!claims.length) return [];
      const pols = rows(await db.from("insurance_policies").select("id, company").in("id", Array.from(new Set(claims.map((c: any) => c.policy_id)))));
      const metlife = new Set(pols.filter((p: any) => /metlife/i.test(p.company ?? "")).map((p: any) => p.id));
      const docs = rows(await db.from("claim_documents").select("claim_id").in("claim_id", claims.map((c: any) => c.id)).eq("tipo_documento", "informe_medico"));
      const done = new Set(docs.map((d: any) => d.claim_id));
      const list = claims.filter((c: any) => metlife.has(c.policy_id) && !done.has(c.id));
      const names = await namesFor(list.map((c: any) => c.user_id));
      return list.map((c: any) => ({ id: c.id as string, label: `${names.get(c.user_id) ?? "Paciente"} · ${c.diagnosis}` }));
    },
  });
}

export function useMiliPatients(enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["mili_my_patients", user?.id],
    enabled: !!user && enabled,
    queryFn: () => myPatients(user!.id),
  });
}
