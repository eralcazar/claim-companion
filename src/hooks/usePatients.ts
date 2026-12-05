import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PatientOption = {
  user_id: string;
  full_name: string;
  email: string;
};

/**
 * Pacientes que la persona puede elegir al crear citas, recetas o estudios.
 * - Perfiles que sus reglas de acceso ya le permiten leer (administrador, broker, ella misma).
 * - Pacientes con relación autorizada (solo nombre), vía la función de nombres relacionados.
 * La base rechaza cualquier registro para un paciente fuera de esa relación.
 */
export function usePatients() {
  return useQuery({
    queryKey: ["patients-list"],
    queryFn: async (): Promise<PatientOption[]> => {
      const [{ data: roles }, { data: related }] = await Promise.all([
        supabase.from("user_roles").select("user_id").eq("role", "paciente"),
        (supabase as any).rpc("mili_related_patient_names"),
      ]);
      const ids = (roles ?? []).map((r) => r.user_id);
      const { data: profiles } = ids.length
        ? await supabase
            .from("profiles")
            .select("user_id, full_name, first_name, paternal_surname, email")
            .in("user_id", ids)
        : { data: [] as any[] };
      const map = new Map<string, PatientOption>();
      for (const r of (related ?? []) as { user_id: string; display_name: string }[]) {
        map.set(r.user_id, { user_id: r.user_id, full_name: r.display_name || "Paciente", email: "" });
      }
      for (const p of (profiles ?? []) as any[]) {
        map.set(p.user_id, {
          user_id: p.user_id,
          full_name:
            p.full_name?.trim() ||
            [p.first_name, p.paternal_surname].filter(Boolean).join(" ") ||
            p.email ||
            "Sin nombre",
          email: p.email ?? "",
        });
      }
      return Array.from(map.values()).sort((a, b) => a.full_name.localeCompare(b.full_name));
    },
  });
}
