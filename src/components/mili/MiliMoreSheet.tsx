import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LogOut, Search } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NAV_GROUPS } from "@/components/AppSidebar";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/contexts/AuthContext";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** "Más": todos los módulos de siempre, con buscador. Respeta los mismos permisos que el menú tradicional. */
export function MiliMoreSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { can } = usePermissions();
  const { signOut } = useAuth();
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const needle = norm(q.trim());
    return NAV_GROUPS.map((g) => ({
      label: g.label,
      items: g.items.filter((i) => can(i.feature) && (!needle || norm(i.title).includes(needle) || norm(g.label).includes(needle))),
    })).filter((g) => g.items.length > 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, can]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-4 py-3 pr-12 text-left">
          <SheetTitle>Más</SheetTitle>
          <SheetDescription>Todos los módulos de la app.</SheetDescription>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar módulo" aria-label="Buscar módulo" className="pl-9" />
          </div>
        </SheetHeader>
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
          {groups.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No hay módulos con ese nombre.</p>}
          {groups.map((g) => (
            <section key={g.label}>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</h3>
              <ul className="grid grid-cols-2 gap-2">
                {g.items.map((i) => (
                  <li key={`${g.label}-${i.url}`}>
                    <Link to={i.url} onClick={() => onOpenChange(false)} className="flex min-h-12 items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      <i.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="min-w-0 leading-tight">{i.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <div className="border-t p-3">
          <Button variant="outline" className="w-full" onClick={() => void signOut()}>
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" /> Cerrar sesión
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
