import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useUiMode } from "@/contexts/UiModeContext";
import { useMiliRoleData } from "@/hooks/useMiliData";

export default function MiliPendientes() {
  const { activeRole } = useUiMode();
  const { data, isLoading, isError } = useMiliRoleData(activeRole);
  useEffect(() => { document.title = "Pendientes · MILI"; }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Pendientes</h1>
        <p className="text-sm text-muted-foreground">Lo que está en curso: en qué va, qué falta y quién sigue.</p>
      </header>
      {isLoading && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Cargando" /></div>}
      {isError && <p className="text-sm text-destructive">No se pudieron cargar tus pendientes.</p>}
      {data && data.pendientes.length === 0 && (
        <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">No tienes pendientes en curso.</CardContent></Card>
      )}
      <ul className="space-y-3">
        {data?.pendientes.map((p) => (
          <li key={p.id}>
            <Link to={p.to} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <Card className="transition-colors hover:bg-muted/50">
                <CardContent className="flex items-center gap-3 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 font-semibold leading-snug">{p.title}</p>
                      <Badge variant="secondary">{p.estado}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Falta:</span> {p.falta}</p>
                    <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Sigue:</span> {p.quien}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </CardContent>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
