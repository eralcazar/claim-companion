import type { Database } from "@/integrations/supabase/types";

export type MiliRole = Database["public"]["Enums"]["app_role"];
export type UiMode = "tradicional" | "mili";
export type MiliActionKey = "agendar_cita" | "registrar_signos" | "borrador_receta" | "borrador_informe_metlife";

/** Modo con el que entra quien todavía no ha elegido. */
export const DEFAULT_UI_MODE: UiMode = "tradicional";

export const ROLE_LABEL: Record<MiliRole, string> = {
  paciente: "Paciente",
  medico: "Médico",
  enfermero: "Enfermería",
  nutricionista: "Nutrición",
  odontologo: "Odontología",
  laboratorio: "Laboratorio",
  flebotomista: "Flebotomista",
  farmacia: "Farmacia",
  farmaceutico: "Farmacéutico",
  admin_farmacia: "Admin. farmacia",
  broker: "Broker",
  admin: "Administrador",
};

/** Nombre de la cuarta pestaña del modo MILI según el rol activo. */
export const FOURTH_TAB: Record<MiliRole, string> = {
  paciente: "Mi salud",
  medico: "Pacientes",
  enfermero: "Pacientes",
  nutricionista: "Pacientes",
  odontologo: "Pacientes",
  laboratorio: "Órdenes",
  flebotomista: "Tomas",
  farmacia: "Mostrador",
  farmaceutico: "Mostrador",
  admin_farmacia: "Negocio",
  broker: "Asegurados",
  admin: "Sistema",
};

export type MiliSuggestion = { label: string; action?: MiliActionKey; to?: string };

/** Sugerencias de un toque. Cada una abre una acción con confirmación o una pantalla existente. */
export const SUGGESTIONS: Record<MiliRole, MiliSuggestion[]> = {
  paciente: [
    { label: "Registrar mi presión", action: "registrar_signos" },
    { label: "Agendar cita", action: "agendar_cita" },
    { label: "Subir estudio", to: "/estudios" },
  ],
  medico: [
    { label: "Preparar receta", action: "borrador_receta" },
    { label: "Pedir estudios", to: "/estudios" },
    { label: "Armar informe MetLife", action: "borrador_informe_metlife" },
    { label: "Agendar cita", action: "agendar_cita" },
  ],
  enfermero: [
    { label: "Registrar signos", action: "registrar_signos" },
    { label: "Anotar sesión", to: "/procedimientos" },
  ],
  nutricionista: [
    { label: "Armar plan", to: "/nutricion" },
    { label: "Revisar mediciones", to: "/nutricion" },
  ],
  odontologo: [
    { label: "Abrir odontograma", to: "/odontograma" },
    { label: "Anotar procedimiento", to: "/procedimientos" },
  ],
  laboratorio: [{ label: "Subir resultado", to: "/laboratorio" }],
  flebotomista: [{ label: "Marcar toma realizada", to: "/laboratorio" }],
  farmacia: [
    { label: "Surtir receta", to: "/farmacia" },
    { label: "Vender", to: "/pos" },
  ],
  farmaceutico: [
    { label: "Surtir receta", to: "/farmacia" },
    { label: "Vender", to: "/pos" },
  ],
  admin_farmacia: [{ label: "Revisar inventario", to: "/farmacia/inventario" }],
  broker: [
    { label: "Iniciar trámite", to: "/reclamos/nuevo" },
    { label: "Pedir documento", to: "/broker" },
    { label: "Armar informe MetLife", action: "borrador_informe_metlife" },
  ],
  admin: [{ label: "Revisar usuarios", to: "/admin/usuarios" }],
};

/** Roles que pueden usar cada acción de MILI (el servidor vuelve a comprobarlo). */
export const ACTION_ROLES: Record<MiliActionKey, MiliRole[]> = {
  agendar_cita: ["paciente", "medico"],
  registrar_signos: ["paciente", "medico", "enfermero"],
  borrador_receta: ["medico"],
  borrador_informe_metlife: ["medico", "paciente", "broker", "admin"],
};

export const ACTION_LABEL: Record<MiliActionKey, string> = {
  agendar_cita: "Agendar cita",
  registrar_signos: "Registrar signos",
  borrador_receta: "Preparar receta",
  borrador_informe_metlife: "Armar informe MetLife",
};

const ROLE_PRIORITY: MiliRole[] = [
  "paciente", "medico", "enfermero", "nutricionista", "odontologo", "laboratorio",
  "flebotomista", "farmaceutico", "farmacia", "admin_farmacia", "broker", "admin",
];

/** Rol activo: el guardado si la persona lo tiene; si no, el primero disponible. */
export function resolveActiveRole(saved: string | null | undefined, roles: MiliRole[]): MiliRole {
  if (saved && roles.includes(saved as MiliRole)) return saved as MiliRole;
  return ROLE_PRIORITY.find((r) => roles.includes(r)) ?? "paciente";
}

export function resolveUiMode(saved: string | null | undefined): UiMode {
  return saved === "mili" || saved === "tradicional" ? saved : DEFAULT_UI_MODE;
}

/** Pantalla en la que se cae al cambiar de modo, conservando el lugar cuando existe en ambos. */
export function pathForMode(pathname: string, target: UiMode): string {
  if (target === "tradicional") {
    if (pathname === "/mili/chat") return "/kari";
    if (pathname.startsWith("/mili/") && pathname !== "/mili/memoria") return "/dashboard";
    return pathname;
  }
  if (pathname === "/kari") return "/mili/chat";
  if (pathname === "/dashboard") return "/mili/hoy";
  return pathname;
}

/** ¿La hora local cae dentro de las horas de silencio? Admite rangos que cruzan la medianoche. */
export function inQuietHours(now: Date, start?: string | null, end?: string | null): boolean {
  if (!start || !end) return false;
  const toMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  const cur = now.getHours() * 60 + now.getMinutes();
  const s = toMin(start);
  const e = toMin(end);
  if (s === e) return false;
  return s < e ? cur >= s && cur < e : cur >= s || cur < e;
}
