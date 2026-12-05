// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DEFAULT_UI_MODE, FOURTH_TAB, inQuietHours, pathForMode, resolveActiveRole, resolveUiMode } from "@/lib/mili/roleConfig";
import { canUseAction, validateAction } from "../../supabase/functions/mili-actions/validate";

const uid = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const now = new Date("2026-12-05T10:00:00Z");

describe("modos de uso", () => {
  it("quien no ha elegido entra en modo tradicional", () => {
    expect(DEFAULT_UI_MODE).toBe("tradicional");
    expect(resolveUiMode(null)).toBe("tradicional");
    expect(resolveUiMode("mili")).toBe("mili");
  });
  it("al cambiar de modo conserva el lugar cuando la pantalla existe en ambos", () => {
    expect(pathForMode("/recetas", "mili")).toBe("/recetas");
    expect(pathForMode("/recetas", "tradicional")).toBe("/recetas");
    expect(pathForMode("/mili/chat", "tradicional")).toBe("/kari");
    expect(pathForMode("/mili/hoy", "tradicional")).toBe("/dashboard");
  });
  it("la cuarta pestaña cambia por rol", () => {
    expect(FOURTH_TAB.paciente).toBe("Mi salud");
    expect(FOURTH_TAB.medico).toBe("Pacientes");
    expect(FOURTH_TAB.laboratorio).toBe("Órdenes");
    expect(FOURTH_TAB.flebotomista).toBe("Tomas");
    expect(FOURTH_TAB.farmaceutico).toBe("Mostrador");
    expect(FOURTH_TAB.admin_farmacia).toBe("Negocio");
    expect(FOURTH_TAB.broker).toBe("Asegurados");
    expect(FOURTH_TAB.admin).toBe("Sistema");
  });
  it("el rol activo solo puede ser uno que la persona tiene", () => {
    expect(resolveActiveRole("admin", ["paciente", "medico"])).toBe("paciente");
    expect(resolveActiveRole("medico", ["paciente", "medico"])).toBe("medico");
  });
  it("las horas de silencio cubren rangos que cruzan la medianoche", () => {
    expect(inQuietHours(new Date(2026, 0, 1, 23, 30), "22:00", "07:00")).toBe(true);
    expect(inQuietHours(new Date(2026, 0, 1, 6, 59), "22:00", "07:00")).toBe(true);
    expect(inQuietHours(new Date(2026, 0, 1, 12, 0), "22:00", "07:00")).toBe(false);
  });
});

describe("acciones de MILI", () => {
  it("un paciente no puede preparar recetas", () => {
    expect(canUseAction("borrador_receta", ["paciente"])).toBe(false);
    expect(validateAction("borrador_receta", {}, { uid, roles: ["paciente"], now }).ok).toBe(false);
  });
  it("un paciente no puede registrar signos ni agendar para otra persona", () => {
    expect(validateAction("registrar_signos", { tipo: "presion", systolic: 120, diastolic: 80, patient_id: other }, { uid, roles: ["paciente"], now }).ok).toBe(false);
    expect(validateAction("agendar_cita", { appointment_date: "2026-12-10T16:00:00Z", patient_id: other }, { uid, roles: ["paciente"], now }).ok).toBe(false);
  });
  it("no agenda citas en el pasado", () => {
    expect(validateAction("agendar_cita", { appointment_date: "2026-12-01T16:00:00Z" }, { uid, roles: ["paciente"], now }).ok).toBe(false);
    const ok = validateAction("agendar_cita", { appointment_date: "2026-12-10T16:00:00Z" }, { uid, roles: ["paciente"], now });
    expect(ok.ok && ok.data.user_id).toBe(uid);
  });
  it("rechaza presiones fuera de rango o invertidas", () => {
    const ctx = { uid, roles: ["paciente"], now };
    expect(validateAction("registrar_signos", { tipo: "presion", systolic: 400, diastolic: 80 }, ctx).ok).toBe(false);
    expect(validateAction("registrar_signos", { tipo: "presion", systolic: 80, diastolic: 120 }, ctx).ok).toBe(false);
    expect(validateAction("registrar_signos", { tipo: "presion", systolic: 120, diastolic: 80 }, ctx).ok).toBe(true);
  });
  it("la receta siempre es borrador: la vista previa lo dice y no trae tabla donde escribir", () => {
    const r = validateAction("borrador_receta", { patient_id: other, medicamento_nombre: "Paracetamol", dosis: 500, frecuencia: "cada_8h", dias_a_tomar: 5 }, { uid, roles: ["medico"], now });
    expect(r.ok && r.preview.draft).toBe(true);
    expect(r.ok && "table" in r.data).toBe(false);
  });
});
