import { useLocation, useNavigate } from "react-router-dom";
import { useUiMode } from "@/contexts/UiModeContext";
import { pathForMode, type UiMode } from "@/lib/mili/roleConfig";
import { cn } from "@/lib/utils";

const OPTIONS: { value: UiMode; label: string }[] = [
  { value: "tradicional", label: "Tradicional" },
  { value: "mili", label: "MILI" },
];

/** Interruptor visible en el encabezado: cambia de modo sin cerrar sesión ni perder lo capturado. */
export function ModeSwitch() {
  const { mode, setMode } = useUiMode();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const choose = (m: UiMode) => {
    if (m === mode) return;
    void setMode(m);
    const target = pathForMode(pathname, m);
    if (target !== pathname) navigate(target);
  };

  return (
    <div role="group" aria-label="Modo de uso" className="inline-flex shrink-0 rounded-full border bg-muted p-0.5">
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={mode === o.value}
          onClick={() => choose(o.value)}
          className={cn(
            "rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:px-3",
            mode === o.value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
