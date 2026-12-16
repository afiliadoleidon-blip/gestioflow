import { useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, Bot, Briefcase, FileText, Home, LogOut, Menu, Plus, Settings, Sparkles, Users, Wallet, Wrench, BellRing, UserPlus, Mic } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "@/components/shared";
import { apiGet, ApiError } from "@/lib/api";
import { useMe } from "@/lib/hooks";
import { usePageMeta } from "@/lib/seo";
import { endSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { FollowUp } from "@/lib/types";

const NAV = [
  { to: "/panel", label: "Inicio", icon: Home },
  { to: "/presupuestos", label: "Presupuestos", icon: FileText },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/servicios", label: "Agenda", icon: Wrench },
  { to: "/finanzas", label: "Finanzas", icon: Wallet },
  { to: "/asistente", label: "Asistente IA", icon: Bot },
  { to: "/seguimiento", label: "Seguimiento", icon: BellRing },
  { to: "/ajustes", label: "Ajustes", icon: Settings },
];

const QUICK = [
  { to: "/presupuestos/nuevo", label: "Nuevo presupuesto", icon: FileText, id: "quick-new-budget" },
  { to: "/clientes?nuevo=1", label: "Nuevo cliente", icon: UserPlus, id: "quick-new-client" },
  { to: "/servicios?nuevo=1", label: "Registrar servicio", icon: Briefcase, id: "quick-new-service" },
  { to: "/asistente?voz=1", label: "Presupuesto por voz (IA)", icon: Mic, id: "quick-voice-budget" },
];

const TITLES: [string, string][] = [
  ["/panel", "Panel"], ["/clientes", "Clientes"], ["/presupuestos", "Presupuestos"], ["/servicios", "Agenda y servicios"],
  ["/finanzas", "Finanzas"], ["/asistente", "Asistente IA"], ["/seguimiento", "Seguimiento"], ["/ajustes", "Ajustes"], ["/pago", "Suscripción"],
];

function daysLeft(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}

export default function AppLayout() {
  const me = useMe();
  const loc = useLocation();
  const nav = useNavigate();
  const [more, setMore] = useState(false);
  const [quick, setQuick] = useState(false);
  usePageMeta(`${TITLES.find(([p]) => loc.pathname.startsWith(p))?.[1] ?? "Panel"} · GestioFlow`);
  const followups = useQuery({ queryKey: ["followups"], queryFn: () => apiGet<FollowUp[]>("/followups"), enabled: !!me.data });

  if (me.error instanceof ApiError && me.error.status === 401) {
    return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  }
  const user = me.data;
  const fuCount = followups.data?.length ?? 0;

  const planChip = user && (
    user.plan_status === "premium" ? (
      <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white" data-testid="plan-chip">Premium</span>
    ) : user.plan_status === "trial" ? (
      <Link to="/ajustes?tab=plan" className="rounded-full bg-brand-light px-2.5 py-0.5 text-xs font-semibold text-[#0E5442]" data-testid="plan-chip">
        Prueba · {daysLeft(user.trial_ends_at)} días
      </Link>
    ) : (
      <Link to="/ajustes?tab=plan" className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]" data-testid="plan-chip">Prueba finalizada</Link>
    )
  );

  return (
    <div className="min-h-dvh bg-page">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col justify-between bg-brand-dark p-5 text-white lg:flex" data-testid="desktop-sidebar">
        <div>
          <Link to="/panel" className="block px-2 py-1"><Logo light /></Link>
          <p className="mt-1 px-2 text-xs text-brand-light/70">Tu negocio de servicios, bajo control.</p>
          <nav className="mt-8 space-y-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                data-testid={`sidebar-link-${to.slice(1)}`}
                className={({ isActive }) =>
                  cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-[background-color,color]",
                    isActive ? "bg-brand text-white shadow-sm" : "text-brand-light/80 hover:bg-white/5 hover:text-white")}
              >
                <Icon className="size-4" />
                {label}
                {to === "/seguimiento" && fuCount > 0 && <span className="ml-auto rounded-full bg-amber-400 px-1.5 text-xs font-bold text-brand-dark">{fuCount}</span>}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
          <p className="truncate text-sm font-semibold" data-testid="sidebar-user-name">{user?.business_name || user?.name || "—"}</p>
          <p className="truncate text-xs text-brand-light/70">{user?.email}</p>
          <div className="mt-2 flex items-center justify-between">
            {planChip}
            <button onClick={() => endSession()} className="flex items-center gap-1 text-xs text-brand-light/80 hover:text-white" data-testid="sidebar-logout-button">
              <LogOut className="size-3.5" /> Salir
            </button>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-white/85 px-4 backdrop-blur-md lg:px-8">
          <Link to="/panel" className="lg:hidden"><Logo /></Link>
          <div className="hidden text-sm text-ink-muted lg:block">Hola, <span className="font-semibold text-ink">{user?.name?.split(" ")[0] ?? ""}</span></div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline">{planChip}</span>
            <button onClick={() => nav("/seguimiento")} aria-label="Avisos de seguimiento" className="relative grid size-10 place-items-center rounded-full hover:bg-brand-subtle" data-testid="header-followups-bell">
              <Bell className="size-5 text-ink" />
              {fuCount > 0 && (
                <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white" data-testid="header-followups-count">{fuCount}</span>
              )}
            </button>
          </div>
        </header>

        {user?.plan_status === "expired" && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FEF3C7] px-4 py-2 text-sm text-[#92400E] lg:px-8" data-testid="trial-expired-banner">
            Tu prueba gratuita ha terminado. El asistente IA requiere el plan Premium.
            <Link to="/ajustes?tab=plan" className="font-semibold underline">Activar Premium · 19,90 €/mes</Link>
          </div>
        )}

        <main key={loc.pathname} className="mx-auto max-w-6xl animate-fade-up px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur-md lg:hidden" data-testid="mobile-bottom-nav">
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV.slice(0, 2).map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} data-testid={`bottom-nav-${to.slice(1)}`} className={({ isActive }) => cn("flex flex-col items-center gap-0.5 text-[11px] font-medium", isActive ? "text-brand" : "text-ink-muted")}>
              <Icon className="size-5" />{label === "Presupuestos" ? "Presup." : label}
            </NavLink>
          ))}
          <div className="flex justify-center">
            <button onClick={() => setQuick(true)} aria-label="Acciones rápidas" className="-mt-6 grid size-14 place-items-center rounded-full bg-brand text-white shadow-lg shadow-brand/30 transition-transform active:scale-95" data-testid="bottom-nav-quick-actions">
              <Plus className="size-6" />
            </button>
          </div>
          <NavLink to="/clientes" data-testid="bottom-nav-clientes" className={({ isActive }) => cn("flex flex-col items-center gap-0.5 text-[11px] font-medium", isActive ? "text-brand" : "text-ink-muted")}>
            <Users className="size-5" />Clientes
          </NavLink>
          <button onClick={() => setMore(true)} className="relative flex flex-col items-center gap-0.5 text-[11px] font-medium text-ink-muted" data-testid="bottom-nav-more">
            <Menu className="size-5" />Más
            {fuCount > 0 && <span className="absolute right-4 top-0 size-2 rounded-full bg-amber-500" />}
          </button>
        </div>
      </nav>

      <Sheet open={quick} onOpenChange={setQuick}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader><SheetTitle>Acciones rápidas</SheetTitle></SheetHeader>
          <div className="grid grid-cols-2 gap-3 p-4 pt-0">
            {QUICK.map(({ to, label, icon: Icon, id }) => (
              <button key={to} onClick={() => { setQuick(false); nav(to); }} className="flex flex-col items-start gap-2 rounded-xl border border-line bg-page p-4 text-left text-sm font-semibold text-ink active:scale-[0.98]" data-testid={`${id}-sheet`}>
                <Icon className="size-5 text-brand" />{label}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader><SheetTitle>Menú</SheetTitle></SheetHeader>
          <div className="space-y-1 p-4 pt-0">
            {NAV.slice(3).map(({ to, label, icon: Icon }) => (
              <button key={to} onClick={() => { setMore(false); nav(to); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-ink hover:bg-brand-subtle" data-testid={`more-link-${to.slice(1)}`}>
                <Icon className="size-5 text-brand" />{label}
                {to === "/seguimiento" && fuCount > 0 && <span className="ml-auto rounded-full bg-amber-500 px-2 text-xs font-bold text-white">{fuCount}</span>}
              </button>
            ))}
            <button onClick={() => endSession()} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-red-700 hover:bg-red-50" data-testid="more-logout-button">
              <LogOut className="size-5" />Cerrar sesión
            </button>
            <p className="flex items-center gap-1 px-3 pt-2 text-xs text-ink-muted"><Sparkles className="size-3" /> GestioFlow · Tu negocio de servicios, bajo control.</p>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
