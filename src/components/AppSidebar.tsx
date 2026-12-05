import {
  Home, FileText, Calendar, Pill, User, Shield, Users, Stethoscope, FolderOpen, Download, LogOut, FolderTree, UserCog, KeyRound, GraduationCap, BadgeCheck, FlaskConical, TrendingUp, HeartPulse, FlaskRound, Store, UserCheck, FileWarning, Package, Boxes, Layers, CreditCard, Activity, ScrollText, Apple
} from "lucide-react";
import { Receipt, Smile, Repeat2, Dumbbell, Moon, Footprints, MapPin } from "lucide-react";
import { NavLink as RouterNavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useImpersonation } from "@/contexts/ImpersonationContext";
import { usePermissions } from "@/hooks/usePermissions";
import type { FeatureKey } from "@/lib/features";
import {
  Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";
import { Bluetooth } from "lucide-react";
import { Bell, ShieldAlert } from "lucide-react";
import { useMyOcrQuota, totalQuota } from "@/hooks/useOcrQuota";
import { useKariBalance } from "@/hooks/useKariTokens";
import { Badge } from "@/components/ui/badge";
import { CareCentralLogo } from "@/components/brand/CareCentralLogo";

export type NavItem = { title: string; url: string; icon: typeof Home; feature: FeatureKey };

const mainItems: NavItem[] = [
  { title: "Panel de Paciente", url: "/dashboard", icon: Home, feature: "inicio" },
];

const saludItems: NavItem[] = [
  { title: "Expediente Digital", url: "/expediente", icon: FolderOpen, feature: "expediente_digital" },
  { title: "Historial de salud", url: "/historial-salud", icon: Activity, feature: "perfil" },
  { title: "Presión arterial", url: "/presion", icon: Activity, feature: "presion_arterial" },
  { title: "Frecuencia cardíaca", url: "/frecuencia-cardiaca", icon: HeartPulse, feature: "perfil" },
  { title: "Sueño", url: "/sueno", icon: Moon, feature: "perfil" },
  { title: "Pasos y actividad", url: "/pasos", icon: Footprints, feature: "perfil" },
  { title: "Recorridos GPS", url: "/recorridos", icon: MapPin, feature: "perfil" },
  { title: "Glucosa", url: "/glucosa", icon: Activity, feature: "expediente_digital" },
  { title: "SpO₂", url: "/oxygen-saturation", icon: Activity, feature: "oxygen_saturation" },
  { title: "Temperatura", url: "/temperatura", icon: Activity, feature: "expediente_digital" },
  { title: "Tendencias", url: "/tendencias", icon: TrendingUp, feature: "tendencias" },
  { title: "Nutrición", url: "/nutricion", icon: Apple, feature: "nutricion" },
  { title: "Actividad", url: "/actividad", icon: Dumbbell, feature: "perfil" },
  { title: "Ejercicios", url: "/ejercicios", icon: Dumbbell, feature: "perfil" },
];

const atencionItems: NavItem[] = [
  { title: "Agenda", url: "/agenda", icon: Calendar, feature: "agenda" },
  { title: "Médico a domicilio", url: "/domicilio", icon: Home, feature: "domicilio" },
  { title: "Procedimientos", url: "/procedimientos", icon: Repeat2, feature: "procedimientos" },
  { title: "Odontograma", url: "/odontograma", icon: Smile, feature: "odontograma" },
];

const segurosItems: NavItem[] = [
  { title: "Solicitudes", url: "/reclamos", icon: FileText, feature: "reclamos" },
  { title: "Pólizas", url: "/polizas", icon: Shield, feature: "polizas" },
  { title: "Formatos", url: "/formatos", icon: Download, feature: "formatos" },
];

const dispositivosItems: NavItem[] = [
  { title: "Dispositivos BLE", url: "/dispositivos", icon: Bluetooth, feature: "perfil" },
  { title: "Compatibilidad tensiómetros", url: "/tensiometros-compatibilidad", icon: Activity, feature: "perfil" },
];

const cuentaItems: NavItem[] = [
  { title: "Perfil", url: "/perfil", icon: User, feature: "perfil" },
  { title: "Mis datos y IA", url: "/mis-datos-ia", icon: Shield, feature: "perfil" },
  { title: "Lo que MILI recuerda", url: "/mili/memoria", icon: Sparkles, feature: "perfil" },
  { title: "Soporte", url: "/soporte", icon: FileText, feature: "perfil" },
];

const brokerItems: NavItem[] = [
  { title: "Panel Broker", url: "/broker", icon: Users, feature: "broker_panel" },
];

const doctorItems: NavItem[] = [
  { title: "Panel Médico", url: "/medico", icon: Stethoscope, feature: "doctor_panel" },
  { title: "Consultorio digital", url: "/consultorio", icon: Stethoscope, feature: "consultorio" },
  { title: "Mis consultorios", url: "/consultorios", icon: Store, feature: "doctor_profile" },
  { title: "Solicitudes sin informe", url: "/medico/reclamos-sin-informe", icon: FileWarning, feature: "claims_without_report" },
  { title: "Facturación", url: "/facturacion", icon: Receipt, feature: "facturacion" },
  { title: "Mi Perfil Médico", url: "/medico/perfil", icon: BadgeCheck, feature: "doctor_profile" },
];

const nurseItems: NavItem[] = [
  { title: "Panel Enfermería", url: "/enfermeria", icon: HeartPulse, feature: "nurse_panel" },
];

const labItems: NavItem[] = [
  { title: "Panel Laboratorio", url: "/laboratorio", icon: FlaskRound, feature: "lab_panel" },
];

const pharmacyItems: NavItem[] = [
  { title: "Panel Farmacia", url: "/farmacia", icon: Store, feature: "pharmacy_panel" },
  { title: "Inventario", url: "/farmacia/inventario", icon: Boxes, feature: "inventory_manager" },
];

const adminItems: NavItem[] = [
  { title: "Panel Admin", url: "/admin", icon: Shield, feature: "admin_panel" },
  { title: "Gestor de Formatos", url: "/admin/gestor-archivos", icon: FolderTree, feature: "format_manager" },
  { title: "Médicos", url: "/admin/medicos", icon: BadgeCheck, feature: "admin_medicos" },
  { title: "Especialidades", url: "/admin/especialidades", icon: GraduationCap, feature: "admin_especialidades" },
  { title: "Gestor de Usuarios", url: "/admin/usuarios", icon: UserCog, feature: "user_manager" },
  { title: "Perfiles de Acceso", url: "/admin/perfiles-acceso", icon: KeyRound, feature: "access_manager" },
  { title: "Accesos Paciente↔Personal", url: "/admin/accesos-pacientes", icon: UserCheck, feature: "patient_personnel_manager" },
  { title: "Productos tienda", url: "/admin/productos", icon: Package, feature: "product_manager" },
  { title: "Paquetes / Planes", url: "/admin/planes", icon: Layers, feature: "plan_manager" },
  { title: "Uso de MILI", url: "/admin/kari-uso", icon: Sparkles, feature: "kari_admin" },
  { title: "Proveedores IA", url: "/admin/ai-providers", icon: KeyRound, feature: "kari_admin" },
  { title: "API Keys IA", url: "/admin/api-keys", icon: KeyRound, feature: "kari_admin" },
  { title: "Dispositivos BLE", url: "/admin/ble-devices", icon: Bluetooth, feature: "admin_panel" },
  { title: "Pruebas de dispositivos", url: "/admin/device-test-requests", icon: Bluetooth, feature: "admin_panel" },
  { title: "Auditoría MCP", url: "/admin/mcp-audit", icon: ShieldAlert, feature: "admin_panel" },
  { title: "Auditoría MexicoEs", url: "/admin/mexicoes-audit", icon: ShieldAlert, feature: "admin_panel" },
  { title: "Marketplace especialistas", url: "/admin/marketplace", icon: BadgeCheck, feature: "admin_panel" },
];

/** Catálogo de navegación reutilizado por el menú "Más" del modo MILI. */
export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  { label: "Inicio", items: mainItems },
  { label: "Salud", items: saludItems },
  { label: "Atención", items: atencionItems },
  { label: "Seguros", items: segurosItems },
  { label: "Dispositivos", items: dispositivosItems },
  { label: "Médico", items: doctorItems },
  { label: "Enfermería", items: nurseItems },
  { label: "Laboratorio", items: labItems },
  { label: "Farmacia", items: pharmacyItems },
  { label: "Broker", items: brokerItems },
  { label: "Administración", items: adminItems },
  {
    label: "Cuenta",
    items: [
      ...cuentaItems,
      { title: "Tokens de MILI", url: "/kari/tokens", icon: Sparkles, feature: "perfil" },
      { title: "Paquetes", url: "/planes", icon: Layers, feature: "perfil" },
      { title: "Mi suscripción", url: "/suscripcion", icon: CreditCard, feature: "perfil" },
      { title: "Avisos", url: "/perfil/notificaciones", icon: Bell, feature: "perfil" },
    ],
  },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const { roles, signOut, user } = useAuth();
  const { actingAsPatientId } = useImpersonation();
  const { can } = usePermissions();
  const { data: ocrQuota } = useMyOcrQuota();
  const { data: kariBalance } = useKariBalance();
  const ocrRemaining = totalQuota(ocrQuota);
  const kariTokens = kariBalance?.balance ?? 0;
  const ocrColor = ocrRemaining === 0 ? "destructive" : ocrRemaining <= 4 ? "secondary" : "default";

  const isActive = (path: string) => location.pathname === path;

  const visibleMain = mainItems.filter((i) => can(i.feature));
  const visibleBroker = brokerItems.filter((i) => can(i.feature));
  const visibleDoctor = doctorItems.filter((i) => can(i.feature));
  const visibleNurse = nurseItems.filter((i) => can(i.feature));
  const visibleLab = labItems.filter((i) => can(i.feature));
  const visiblePharmacy = pharmacyItems.filter((i) => can(i.feature));
  const visibleAdmin = adminItems.filter((i) => can(i.feature));
  const visibleSalud = saludItems.filter((i) => can(i.feature));
  const visibleAtencion = atencionItems.filter((i) => can(i.feature));
  const visibleSeguros = segurosItems.filter((i) => can(i.feature));
  const visibleDispositivos = dispositivosItems.filter((i) => can(i.feature));
  const visibleCuenta = cuentaItems.filter((i) => can(i.feature));

  // Acceso del paciente a su propio consultorio digital (solo lectura del mapa corporal).
  const patientConsultorioId = actingAsPatientId ?? user?.id;
  const showPatientConsultorio = !!patientConsultorioId && (roles.includes("paciente") || !!actingAsPatientId);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <div
          className={cn(
            "flex items-center gap-2 py-2",
            collapsed ? "justify-center px-1" : "px-2",
          )}
        >
          <div
            className="rounded-xl p-0.5 flex-shrink-0"
            style={{ background: "var(--gradient-brand)" }}
          >
            <div className="rounded-[10px] bg-sidebar p-1">
              <CareCentralLogo size={collapsed ? 36 : 48} />
            </div>
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight min-w-0">
              <span className="font-heading font-bold text-sidebar-foreground text-base truncate">
                MILI
              </span>
              <span className="text-[10px] text-sidebar-foreground/60 truncate">
                Tu salud conectada
              </span>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{!collapsed && "Inicio"}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {visibleMain.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <RouterNavLink to={item.url} className={cn("flex items-center gap-2")}>
                      <item.icon className="h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </RouterNavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {showPatientConsultorio && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={location.pathname === "/consultorio"}>
                    <RouterNavLink
                      to={`/consultorio?paciente=${patientConsultorioId}`}
                      className={cn("flex items-center gap-2")}
                    >
                      <Stethoscope className="h-4 w-4" />
                      {!collapsed && <span>Mi Consultorio digital</span>}
                    </RouterNavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {visibleSalud.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Salud"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleSalud.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleAtencion.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Atención"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleAtencion.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleSeguros.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Seguros"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleSeguros.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleBroker.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Broker"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleBroker.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleDoctor.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Médico"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleDoctor.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleNurse.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Enfermería"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleNurse.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleLab.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Laboratorio"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleLab.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visiblePharmacy.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Farmacia"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visiblePharmacy.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {(roles.includes("admin") || visibleAdmin.length > 0) && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Admin"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {(roles.includes("admin") ? adminItems : visibleAdmin).map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleDispositivos.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Dispositivos"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleDispositivos.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {visibleCuenta.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{!collapsed && "Cuenta"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {visibleCuenta.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)}>
                      <RouterNavLink to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </RouterNavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={location.pathname.startsWith("/kari")}>
              <RouterNavLink to="/kari" className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                {!collapsed && (
                  <span className="flex-1 flex items-center justify-between">
                    <span>Pregúntale a MILI</span>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
                      {kariTokens >= 1000 ? `${(kariTokens / 1000).toFixed(1)}k` : kariTokens}
                    </Badge>
                  </span>
                )}
              </RouterNavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={location.pathname === "/planes"}>
              <RouterNavLink to="/planes" className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                {!collapsed && <span className="flex-1">Mis planes</span>}
              </RouterNavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={location.pathname === "/suscripcion"}>
              <RouterNavLink to="/suscripcion" className="flex items-center gap-2">
                <BadgeCheck className="h-4 w-4" />
                {!collapsed && <span>Mi suscripción</span>}
              </RouterNavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={location.pathname === "/planes" && location.hash === "#ocr"}>
              <RouterNavLink to="/planes#ocr" className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4" />
                {!collapsed && (
                  <span className="flex-1 flex items-center justify-between">
                    <span>Escaneos OCR</span>
                    <Badge variant={ocrColor as any} className="text-[10px] px-1.5 py-0 h-4">
                      {ocrRemaining}
                    </Badge>
                  </span>
                )}
              </RouterNavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={location.pathname === "/legal"}>
              <RouterNavLink to="/legal" className="flex items-center gap-2">
                <ScrollText className="h-4 w-4" />
                {!collapsed && <span>Términos y Privacidad</span>}
              </RouterNavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={signOut} className="text-destructive">
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Cerrar sesión</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
