import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { resolveActiveRole, resolveUiMode, type MiliRole, type UiMode } from "@/lib/mili/roleConfig";

type Ctx = {
  mode: UiMode;
  setMode: (m: UiMode) => Promise<void>;
  /** true mientras la persona no ha elegido modo por primera vez */
  needsChoice: boolean;
  activeRole: MiliRole;
  setActiveRole: (r: MiliRole) => Promise<void>;
  firstName: string;
};

const UiModeContext = createContext<Ctx | null>(null);
const lsKey = (uid: string) => `mili_ui_mode:${uid}`;

export function UiModeProvider({ children }: { children: ReactNode }) {
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const uid = user?.id;

  const [mode, setModeState] = useState<UiMode>(() =>
    resolveUiMode(uid && typeof window !== "undefined" ? localStorage.getItem(lsKey(uid)) : null),
  );
  const [roleOverride, setRoleOverride] = useState<MiliRole | null>(null);

  const { data: profile, isFetched } = useQuery({
    queryKey: ["profile_ui_mode", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("ui_mode, active_role, first_name, full_name")
        .eq("user_id", uid!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (profile?.ui_mode) setModeState(resolveUiMode(profile.ui_mode));
  }, [profile?.ui_mode]);

  const setMode = useCallback(
    async (m: UiMode) => {
      if (!uid) return;
      setModeState(m);
      localStorage.setItem(lsKey(uid), m);
      const { error } = await supabase.from("profiles").update({ ui_mode: m }).eq("user_id", uid);
      if (error) toast.error("No se pudo guardar tu preferencia de modo.");
      qc.setQueryData(["profile_ui_mode", uid], (old: any) => (old ? { ...old, ui_mode: m } : old));
    },
    [uid, qc],
  );

  const activeRole = roleOverride && roles.includes(roleOverride)
    ? roleOverride
    : resolveActiveRole(profile?.active_role, roles as MiliRole[]);

  const setActiveRole = useCallback(
    async (r: MiliRole) => {
      if (!uid) return;
      const { error } = await supabase.rpc("set_active_role", { _user_id: uid, _role: r });
      if (error) {
        toast.error(error.message || "No se pudo cambiar de rol.");
        return;
      }
      setRoleOverride(r);
      qc.invalidateQueries({ queryKey: ["profile_active_role"] });
      qc.invalidateQueries({ queryKey: ["profile_ui_mode"] });
    },
    [uid, qc],
  );

  const value = useMemo<Ctx>(
    () => ({
      mode,
      setMode,
      needsChoice: !!uid && isFetched && !!profile && !profile.ui_mode,
      activeRole,
      setActiveRole,
      firstName: profile?.first_name?.trim() || profile?.full_name?.trim().split(" ")[0] || "",
    }),
    [mode, setMode, uid, isFetched, profile, activeRole, setActiveRole],
  );

  return <UiModeContext.Provider value={value}>{children}</UiModeContext.Provider>;
}

export function useUiMode(): Ctx {
  const ctx = useContext(UiModeContext);
  if (!ctx) throw new Error("useUiMode debe usarse dentro de UiModeProvider");
  return ctx;
}
