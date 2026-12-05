import { useState } from "react";
import { NavLink } from "react-router-dom";
import { ListChecks, Menu, Sun, UserRound, Users, ClipboardList, Store, BarChart3, ShieldCheck, Settings2, Droplets } from "lucide-react";
import { useUiMode } from "@/contexts/UiModeContext";
import { useMiliRoleData } from "@/hooks/useMiliData";
import { FOURTH_TAB, type MiliRole } from "@/lib/mili/roleConfig";
import { MiliMoreSheet } from "@/components/mili/MiliMoreSheet";
import { CareCentralLogo } from "@/components/brand/CareCentralLogo";
import miliAvatar from "@/assets/mili-avatar.png.asset.json";
import { cn } from "@/lib/utils";

const ROLE_ICON: Record<MiliRole, typeof Sun> = {
  paciente: UserRound, medico: Users, enfermero: Users, nutricionista: Users, odontologo: Users,
  laboratorio: ClipboardList, flebotomista: Droplets, farmacia: Store, farmaceutico: Store,
  admin_farmacia: BarChart3, broker: ShieldCheck, admin: Settings2,
};

function useTabs() {
  const { activeRole } = useUiMode();
  const { data } = useMiliRoleData(activeRole);
  return [
    { to: "/mili/hoy", label: "Hoy", icon: Sun, badge: data?.hoy.filter((c) => c.urgency === 3).length ?? 0, avatar: false },
    { to: "/mili/chat", label: "MILI", icon: Sun, badge: 0, avatar: true },
    { to: "/mili/pendientes", label: "Pendientes", icon: ListChecks, badge: data?.pendientes.length ?? 0, avatar: false },
    { to: "/mili/rol", label: FOURTH_TAB[activeRole], icon: ROLE_ICON[activeRole], badge: 0, avatar: false },
  ];
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">
      {n > 9 ? "9+" : n}
      <span className="sr-only"> por atender</span>
    </span>
  );
}

/** Celular: las pestañas del modo MILI van abajo. */
export function MiliBottomTabs() {
  const tabs = useTabs();
  const [more, setMore] = useState(false);
  return (
    <>
      <nav aria-label="Navegación del modo MILI" className="fixed inset-x-0 bottom-0 z-50 border-t border-sidebar-border bg-sidebar/95 backdrop-blur md:hidden">
        <div className="flex h-16 items-stretch justify-around px-1 pb-[env(safe-area-inset-bottom)]">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} className={({ isActive }) => cn("flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[11px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", isActive ? "font-semibold text-primary" : "text-sidebar-foreground/70")}>
              <span className="relative">
                {t.avatar ? <img src={miliAvatar.url} alt="" className="h-6 w-6 rounded-md object-cover" /> : <t.icon className="h-5 w-5" aria-hidden="true" />}
                <Badge n={t.badge} />
              </span>
              <span className="max-w-full truncate">{t.label}</span>
            </NavLink>
          ))}
          <button type="button" onClick={() => setMore(true)} className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[11px] text-sidebar-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Menu className="h-5 w-5" aria-hidden="true" />
            <span>Más</span>
          </button>
        </div>
      </nav>
      <MiliMoreSheet open={more} onOpenChange={setMore} />
    </>
  );
}

/** Escritorio: las mismas pestañas en una barra lateral. */
export function MiliSideRail() {
  const tabs = useTabs();
  const [more, setMore] = useState(false);
  return (
    <>
      <nav aria-label="Navegación del modo MILI" className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col gap-1 border-r border-sidebar-border bg-sidebar p-3 md:flex">
        <div className="mb-3 flex items-center gap-2 px-2 py-2">
          <CareCentralLogo size={44} withText />
          <span className="text-[11px] leading-tight text-sidebar-foreground/60">Tu salud conectada</span>
        </div>
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} className={({ isActive }) => cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", isActive ? "bg-primary/15 font-semibold text-primary" : "text-sidebar-foreground/80 hover:bg-sidebar-accent")}>
            <span className="relative">
              {t.avatar ? <img src={miliAvatar.url} alt="" className="h-6 w-6 rounded-md object-cover" /> : <t.icon className="h-5 w-5" aria-hidden="true" />}
              <Badge n={t.badge} />
            </span>
            <span className="truncate">{t.label}</span>
          </NavLink>
        ))}
        <button type="button" onClick={() => setMore(true)} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <Menu className="h-5 w-5" aria-hidden="true" />
          <span>Más</span>
        </button>
      </nav>
      <MiliMoreSheet open={more} onOpenChange={setMore} />
    </>
  );
}
