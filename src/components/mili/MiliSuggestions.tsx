import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUiMode } from "@/contexts/UiModeContext";
import { ACTION_ROLES, SUGGESTIONS, type MiliActionKey } from "@/lib/mili/roleConfig";
import { MiliActionDialog, type MiliActionResult } from "@/components/mili/MiliActionDialog";

const chip = "inline-flex min-h-10 items-center rounded-full border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

/** Sugerencias de un toque del rol activo. Las acciones piden confirmación; las demás abren la pantalla de siempre. */
export function MiliSuggestions({ onDone, only }: { onDone?: (r: MiliActionResult) => void; only?: MiliActionKey[] }) {
  const { activeRole } = useUiMode();
  const { roles } = useAuth();
  const [action, setAction] = useState<MiliActionKey | null>(null);
  const items = SUGGESTIONS[activeRole].filter((s) => {
    if (only) return !!s.action && only.includes(s.action);
    return !s.action || ACTION_ROLES[s.action].some((r) => roles.includes(r));
  });
  if (!items.length) return null;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {items.map((s) =>
          s.action ? (
            <button key={s.label} type="button" className={chip} onClick={() => setAction(s.action!)}>{s.label}</button>
          ) : (
            <Link key={s.label} to={s.to!} className={chip}>{s.label}</Link>
          ),
        )}
      </div>
      <MiliActionDialog action={action} onClose={() => setAction(null)} onDone={onDone} />
    </>
  );
}
