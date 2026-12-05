// Validación pura de las acciones de MILI. Sin dependencias: la usa el servidor y las pruebas.
export type ActionKey = "agendar_cita" | "registrar_signos" | "borrador_receta" | "borrador_informe_metlife";
export type Preview = { title: string; lines: string[]; draft: boolean };
export type Ctx = { uid: string; roles: string[]; now: Date };
export type Validated =
  | { ok: true; data: Record<string, unknown>; preview: Preview }
  | { ok: false; error: string };

/** Roles que pueden usar cada acción. */
export const ACTION_ROLES: Record<ActionKey, string[]> = {
  agendar_cita: ["paciente", "medico"],
  registrar_signos: ["paciente", "medico", "enfermero"],
  borrador_receta: ["medico"],
  borrador_informe_metlife: ["medico", "paciente", "broker", "admin"],
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const APPT_TYPES = ["consulta", "estudio", "procedimiento"];
const FRECUENCIAS = ["cada_4h", "cada_6h", "cada_8h", "cada_12h", "cada_24h", "cada_48h", "semanal", "otro"];
const FREC_LABEL: Record<string, string> = {
  cada_4h: "cada 4 horas", cada_6h: "cada 6 horas", cada_8h: "cada 8 horas", cada_12h: "cada 12 horas",
  cada_24h: "cada 24 horas", cada_48h: "cada 48 horas", semanal: "una vez por semana", otro: "otra frecuencia",
};

const fail = (error: string): Validated => ({ ok: false, error });
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown): number => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
const between = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi;
const fmt = (d: Date) =>
  d.toLocaleString("es-MX", { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function isActionKey(a: unknown): a is ActionKey {
  return typeof a === "string" && a in ACTION_ROLES;
}

export function canUseAction(action: ActionKey, roles: string[]): boolean {
  return ACTION_ROLES[action].some((r) => roles.includes(r));
}

export function validateAction(action: ActionKey, raw: unknown, ctx: Ctx): Validated {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (!canUseAction(action, ctx.roles)) return fail("Tu rol no puede usar esta acción.");
  const patientName = str(input.patient_name, 120);
  const otherPatient = typeof input.patient_id === "string" && input.patient_id !== "" && input.patient_id !== ctx.uid;
  if (otherPatient && !UUID.test(input.patient_id as string)) return fail("Paciente no válido.");
  const clinical = ctx.roles.includes("medico") || ctx.roles.includes("enfermero");

  if (action === "agendar_cita") {
    const date = new Date(str(input.appointment_date, 40));
    if (Number.isNaN(date.getTime())) return fail("Indica fecha y hora de la cita.");
    if (date.getTime() < ctx.now.getTime() + 5 * 60_000) return fail("La cita debe ser en el futuro.");
    if (date.getTime() > ctx.now.getTime() + 366 * 86_400_000) return fail("La cita no puede ser a más de un año.");
    const type = str(input.appointment_type, 20) || "consulta";
    if (!APPT_TYPES.includes(type)) return fail("Tipo de cita no válido.");
    const notes = str(input.notes, 500);
    const doctorName = str(input.doctor_name, 120);
    if (otherPatient && !ctx.roles.includes("medico")) return fail("Solo un médico puede agendar para otra persona.");
    const data: Record<string, unknown> = otherPatient
      ? { user_id: input.patient_id, doctor_id: ctx.uid, appointment_date: date.toISOString(), appointment_type: type, notes }
      : { user_id: ctx.uid, appointment_date: date.toISOString(), appointment_type: type, notes, doctor_name_manual: doctorName || null };
    const lines = [`Cuándo: ${fmt(date)}`, `Tipo: ${type}`];
    lines.push(otherPatient ? `Paciente: ${patientName || "paciente seleccionado"}` : "Para: ti");
    if (!otherPatient && doctorName) lines.push(`Con: ${doctorName}`);
    if (notes) lines.push(`Notas: ${notes}`);
    return { ok: true, data, preview: { title: "Se agendará esta cita", lines, draft: false } };
  }

  if (action === "registrar_signos") {
    if (otherPatient && !clinical) return fail("Solo personal clínico puede registrar signos de otra persona.");
    const patient_id = otherPatient ? (input.patient_id as string) : ctx.uid;
    const tipo = str(input.tipo, 20);
    const who = otherPatient ? `Paciente: ${patientName || "paciente seleccionado"}` : "Para: ti";
    const at = ctx.now.toISOString();
    if (tipo === "presion") {
      const s = num(input.systolic), d = num(input.diastolic);
      if (!between(s, 60, 260)) return fail("La presión sistólica debe estar entre 60 y 260.");
      if (!between(d, 30, 160)) return fail("La presión diastólica debe estar entre 30 y 160.");
      if (s <= d) return fail("La sistólica debe ser mayor que la diastólica.");
      const hasPulse = input.pulse !== undefined && input.pulse !== null && input.pulse !== "";
      const p = num(input.pulse);
      if (hasPulse && !between(p, 30, 220)) return fail("El pulso debe estar entre 30 y 220.");
      return {
        ok: true,
        data: { table: "blood_pressure_readings", row: { patient_id, systolic: Math.round(s), diastolic: Math.round(d), pulse: hasPulse ? Math.round(p) : null, taken_at: at, source: "manual" } },
        preview: { title: "Se registrará esta medición", lines: [`Presión arterial: ${Math.round(s)}/${Math.round(d)} mmHg`, ...(hasPulse ? [`Pulso: ${Math.round(p)} lpm`] : []), who, "Momento: ahora"], draft: false },
      };
    }
    if (tipo === "glucosa") {
      const g = num(input.glucose_mgdl);
      if (!between(g, 20, 600)) return fail("La glucosa debe estar entre 20 y 600 mg/dL.");
      return {
        ok: true,
        data: { table: "glucose_readings", row: { patient_id, glucose_mgdl: Math.round(g), taken_at: at, source: "manual" } },
        preview: { title: "Se registrará esta medición", lines: [`Glucosa: ${Math.round(g)} mg/dL`, who, "Momento: ahora"], draft: false },
      };
    }
    if (tipo === "temperatura") {
      const t = num(input.temperature_c);
      if (!between(t, 30, 43)) return fail("La temperatura debe estar entre 30 y 43 °C.");
      const v = Math.round(t * 10) / 10;
      return {
        ok: true,
        data: { table: "temperature_readings", row: { patient_id, temperature_c: v, taken_at: at, source: "manual" } },
        preview: { title: "Se registrará esta medición", lines: [`Temperatura: ${v} °C`, who, "Momento: ahora"], draft: false },
      };
    }
    return fail("Elige qué signo registrar.");
  }

  if (action === "borrador_receta") {
    if (!otherPatient) return fail("Elige al paciente.");
    const medicamento = str(input.medicamento_nombre, 120);
    if (medicamento.length < 2) return fail("Escribe el medicamento.");
    const dosis = num(input.dosis);
    if (!between(dosis, 0.001, 100000)) return fail("Indica la dosis.");
    const unidad = str(input.unidad_dosis, 20) || "mg";
    const frecuencia = str(input.frecuencia, 20);
    if (!FRECUENCIAS.includes(frecuencia)) return fail("Elige la frecuencia.");
    const dias = num(input.dias_a_tomar);
    if (!between(dias, 1, 365) || !Number.isInteger(dias)) return fail("Los días deben estar entre 1 y 365.");
    const indicacion = str(input.indicacion, 500);
    const draft = {
      patient_id: input.patient_id, patient_name: patientName || "Paciente seleccionado", indicacion, observaciones: "", estado: "activa",
      items: [{ medicamento_nombre: medicamento, dosis, unidad_dosis: unidad, frecuencia, dias_a_tomar: dias, via_administracion: "oral", indicacion }],
    };
    return {
      ok: true,
      data: { draft },
      preview: {
        title: "Borrador de receta (no se guarda ni se firma)",
        lines: [`Paciente: ${patientName || "paciente seleccionado"}`, `Medicamento: ${medicamento}`, `Dosis: ${dosis} ${unidad}, ${FREC_LABEL[frecuencia]}`, `Duración: ${dias} ${dias === 1 ? "día" : "días"}`, ...(indicacion ? [`Indicación: ${indicacion}`] : []), "Tú revisas, corriges y guardas la receta en la pantalla de recetas."],
        draft: true,
      },
    };
  }

  // borrador_informe_metlife
  const claimId = str(input.claim_id, 40);
  if (!UUID.test(claimId)) return fail("Elige la solicitud.");
  return {
    ok: true,
    data: { claim_id: claimId },
    preview: {
      title: "Borrador de informe médico MetLife (no se firma ni se envía)",
      lines: [`Solicitud: ${str(input.claim_label, 160) || "solicitud seleccionada"}`, "Se abrirá el informe con los datos que ya existen en el expediente.", "Tú revisas, completas y firmas."],
      draft: true,
    },
  };
}
