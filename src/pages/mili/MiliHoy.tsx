import { useEffect } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CalendarClock, Info, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useUiMode } from "@/contexts/UiModeContext";
import { useMiliMemory, useMiliRoleData } from "@/hooks/useMiliData";
import { ROLE_LABEL } from "@/lib/mili/roleConfig";
import { MiliSuggestions } from "@/components/mili/MiliSuggestions";
import { cn } from "@/lib/utils";

const URGENCY = {
  3: { label: "Atender ya", icon: AlertTriangle, cls: "border-destructive/50 bg-destructive/5", tag: "bg-destructive text-destructive-foreground" },
  2: { label: "Hoy", icon: CalendarClock, cls: "border-primary/40", tag: "bg-primary/15 text-primary" },
  1: { label: "Para saber", icon: Info, cls: "", tag: "bg-muted text-muted-foreground" },
} as const;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

export default function MiliHoy() {
  const { activeRole, firstName } = useUiMode();
  const { data, isLoading, isError, refetch } = useMiliRoleData(activeRole);
  const { data: memory } = useMiliMemory();
  const name = memory?.nombre_preferido || firstName;

  useEffect(() => { document.title = "Hoy · MILI"; }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="font-heading text-2xl font-bold tracking-tight">{greeting()}{name ? `, ${name}` : ""}</h1>
        <p className="text-sm text-muted-foreground">Esto es lo que importa hoy como {ROLE_LABEL[activeRole].toLowerCase()}.</p>
      </header>

      <MiliSuggestions />

      {isLoading && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Cargando" /></div>}
      {isError && (
        <Card><CardContent className="space-y-2 p-4 text-sm">
          <p>No se pudo cargar tu resumen de hoy.</p>
          <Button size="sm" variant="outline" onClick={() => void refetch()}>Reintentar</Button>
        </CardContent></Card>
      )}
      {data && data.hoy.length === 0 && (
        <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">No hay nada urgente por ahora. Usa una sugerencia o pídele algo a MILI.</CardContent></Card>
      )}

      <ul className="space-y-3">
        {data?.hoy.map((c) => {
          const u = URGENCY[c.urgency];
          return (
            <li key={c.id}>
              <Card className={cn("border", u.cls)}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <span className={cn("mb-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", u.tag)}>
                      <u.icon className="h-3 w-3" aria-hidden="true" />{u.label}
                    </span>
                    <p className="font-semibold leading-snug">{c.title}</p>
                    {c.detail && <p className="text-sm text-muted-foreground">{c.detail}</p>}
                  </div>
                  <Button asChild size="sm" className="shrink-0 self-start sm:self-center"><Link to={c.to}>{c.actionLabel}</Link></Button>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
