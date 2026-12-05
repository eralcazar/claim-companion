import { useNavigate, useLocation } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUiMode } from "@/contexts/UiModeContext";
import { DEFAULT_UI_MODE, pathForMode, type UiMode } from "@/lib/mili/roleConfig";
import { LayoutGrid, Sparkles } from "lucide-react";

/** Primera entrada: la persona elige cómo usar la app. Si cierra sin elegir, queda en tradicional. */
export function ModeOnboardingDialog() {
  const { needsChoice, setMode } = useUiMode();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const choose = (m: UiMode) => {
    void setMode(m);
    const target = pathForMode(pathname, m);
    if (target !== pathname) navigate(target);
  };

  return (
    <Dialog open={needsChoice} onOpenChange={(o) => { if (!o) choose(DEFAULT_UI_MODE); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>¿Cómo quieres usar MILI?</DialogTitle>
          <DialogDescription>Puedes cambiarlo cuando quieras desde el encabezado.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <button type="button" onClick={() => choose("tradicional")} className="flex items-start gap-3 rounded-2xl border-2 border-primary p-4 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <LayoutGrid className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="block font-semibold">Modo tradicional</span>
              <span className="block text-sm text-muted-foreground">Menús y módulos de siempre; tú decides a dónde ir.</span>
            </span>
          </button>
          <button type="button" onClick={() => choose("mili")} className="flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <span className="block font-semibold">Modo MILI</span>
              <span className="block text-sm text-muted-foreground">MILI te dice qué importa hoy y prepara el trabajo; tú revisas y apruebas.</span>
            </span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
