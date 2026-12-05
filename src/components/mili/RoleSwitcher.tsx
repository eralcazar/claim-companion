import { useAuth } from "@/contexts/AuthContext";
import { useUiMode } from "@/contexts/UiModeContext";
import { ROLE_LABEL, type MiliRole } from "@/lib/mili/roleConfig";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Cambio de rol activo desde el encabezado; solo aparece si la persona tiene varios roles. */
export function RoleSwitcher() {
  const { roles } = useAuth();
  const { activeRole, setActiveRole } = useUiMode();
  if (roles.length <= 1) return null;
  return (
    <Select value={activeRole} onValueChange={(v) => void setActiveRole(v as MiliRole)}>
      <SelectTrigger aria-label="Rol activo" className="h-8 w-auto max-w-[9.5rem] gap-1 rounded-full px-3 text-xs font-medium">
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {(roles as MiliRole[]).map((r) => (
          <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
