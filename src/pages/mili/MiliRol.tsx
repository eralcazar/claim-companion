import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useUiMode } from "@/contexts/UiModeContext";
import { useMiliRoleData } from "@/hooks/useMiliData";
import { FOURTH_TAB } from "@/lib/mili/roleConfig";
import { MiliSuggestions } from "@/components/mili/MiliSuggestions";

/** Cuarta pestaña: cambia con el rol activo (Mi salud, Pacientes, Órdenes, Mostrador…). */
export default function MiliRol() {
  const { activeRole } = useUiMode();
  const { data, isLoading, isError } = useMiliRoleData(activeRole);
  const title = FOURTH_TAB[activeRole];
  useEffect(() => { document.title = `${title} · MILI`; }, [title]);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="font-heading text-2xl font-bold tracking-tight">{title}</h1>
      <MiliSuggestions />
      {isLoading && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Cargando" /></div>}
      {isError && <p className="text-sm text-destructive">No se pudo cargar esta sección.</p>}
      {data && data.lista.length === 0 && (
        <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Todavía no hay nada que mostrar aquí.</CardContent></Card>
      )}
      <ul className="space-y-2">
        {data?.lista.map((r) => (
          <li key={r.id}>
            <Link to={r.to} className="flex min-h-14 items-center gap-3 rounded-2xl border bg-card px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug">{r.title}</p>
                {r.subtitle && <p className="text-sm text-muted-foreground">{r.subtitle}</p>}
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
