import { useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { BottomNav } from "@/components/BottomNav";
import { useIsMobile } from "@/hooks/use-mobile";
import { ImpersonationBanner } from "@/components/ImpersonationBanner";
import { NotificationBell } from "@/components/NotificationBell";
import { CareCentralLogo } from "@/components/brand/CareCentralLogo";
import { KariFloatingButton } from "@/components/kari/KariFloatingButton";
import { BrandSplash } from "@/components/brand/BrandSplash";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { PrivacyConsentTracker } from "@/components/legal/PrivacyConsentTracker";
import { CfdiTestModeBanner } from "@/components/facturacion/CfdiModeBadge";
import { KeyboardShortcutsHelp } from "@/components/KeyboardShortcutsHelp";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { ActiveLocationSelector } from "@/components/ActiveLocationSelector";
import { UiModeProvider, useUiMode } from "@/contexts/UiModeContext";
import { ModeSwitch } from "@/components/mili/ModeSwitch";
import { RoleSwitcher } from "@/components/mili/RoleSwitcher";
import { MiliBottomTabs, MiliSideRail } from "@/components/mili/MiliNav";
import { MiliAskBar } from "@/components/mili/MiliAskBar";
import { ModeOnboardingDialog } from "@/components/mili/ModeOnboardingDialog";
import { useMiliMemory, useMiliRoleData } from "@/hooks/useMiliData";
import { useNotificationPreferences } from "@/hooks/useNotificationPreferences";
import { inQuietHours } from "@/lib/mili/roleConfig";
import { TermsAcceptanceGate } from "@/components/legal/TermsAcceptanceGate";

export function AppLayout() {
  return (
    <TermsAcceptanceGate>
      <UiModeProvider>
        <Shell />
      </UiModeProvider>
    </TermsAcceptanceGate>
  );
}

/** Aviso proactivo de MILI: una vez al día, solo si hay algo urgente, respetando horas de silencio y el interruptor del usuario. */
function MiliProactiveNotice() {
  const { activeRole } = useUiMode();
  const { data } = useMiliRoleData(activeRole);
  const { data: memory } = useMiliMemory();
  const { data: prefs } = useNotificationPreferences();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!data || !memory || !prefs) return;
    if (memory.avisos_proactivos === "no") return;
    if (prefs.quiet_hours_enabled && inQuietHours(new Date(), prefs.quiet_hours_start, prefs.quiet_hours_end)) return;
    const urgent = data.hoy.filter((c) => c.urgency === 3).length;
    if (!urgent || pathname === "/mili/hoy") return;
    const key = `mili_aviso:${activeRole}:${new Date().toDateString()}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    toast(`MILI: tienes ${urgent} ${urgent === 1 ? "asunto" : "asuntos"} por atender ya`, {
      action: { label: "Ver", onClick: () => navigate("/mili/hoy") },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, memory, prefs, activeRole]);
  return null;
}

function Shell() {
  const isMobile = useIsMobile();
  const { mode } = useUiMode();
  const mili = mode === "mili";
  const navigate = useNavigate();
  const { pathname } = useLocation();
  usePushNotifications();
  useKeyboardShortcuts();

  // Al entrar a la app en modo MILI se aterriza en "Hoy" (una sola vez; después el panel sigue disponible en "Más").
  const landed = useRef(false);
  useEffect(() => {
    if (!mili || landed.current) return;
    landed.current = true;
    if (pathname === "/dashboard") navigate("/mili/hoy", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mili]);

  return (
    <SidebarProvider>
      <BrandSplash />
      <PrivacyConsentTracker />
      <ModeOnboardingDialog />
      {mili && <MiliProactiveNotice />}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>
      <div className="min-h-screen flex w-full">
        {/* La navegación cambia con el modo; el contenido de abajo conserva su lugar y lo capturado. */}
        <div key="nav" className="contents">
          {!isMobile && (mili ? <MiliSideRail /> : <AppSidebar />)}
        </div>

        <div key="content" className={`flex-1 flex flex-col min-w-0 ${isMobile && mili ? "pb-16" : ""}`}>
          <header className="h-16 flex items-center border-b px-3 md:px-4 gap-2 md:gap-3 bg-background/80 backdrop-blur">
            {!isMobile && !mili && (
              <>
                <SidebarTrigger />
                <div className="h-6 w-px bg-border" />
              </>
            )}
            {(isMobile || !mili) && <CareCentralLogo size={isMobile ? (mili ? 32 : 44) : 52} withText />}
            <div className="ml-auto flex min-w-0 items-center gap-1.5">
              {mili && <RoleSwitcher />}
              <ModeSwitch />
              {!isMobile && <ActiveLocationSelector />}
              {!isMobile && !mili && <KeyboardShortcutsHelp />}
              <NotificationBell />
            </div>
          </header>

          <ImpersonationBanner />
          <CfdiTestModeBanner />

          <main id="main-content" tabIndex={-1} className={`flex-1 p-4 focus:outline-none ${isMobile && !mili ? "pb-20" : ""}`}>
            <Outlet />
          </main>

          {mili && <MiliAskBar />}
        </div>

        {isMobile && (mili ? <MiliBottomTabs /> : <BottomNav />)}
        {!mili && <KariFloatingButton />}
      </div>
    </SidebarProvider>
  );
}
