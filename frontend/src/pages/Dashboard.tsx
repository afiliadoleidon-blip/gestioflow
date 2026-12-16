import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Activity as ActivityIcon, BellRing, Bot, CalendarClock, CheckCircle2, Clock, Euro, FileText, Plus, UserPlus, Wrench, X } from "lucide-react";
import { EmptyState, Panel, ServiceBadge, StatCard } from "@/components/shared";
import { buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { eur, fmtDate, fmtDateTime } from "@/lib/format";
import { useMe } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import type { Dashboard as DashboardData, FollowUp } from "@/lib/types";

const QUICK = [
  { to: "/presupuestos/nuevo", label: "Nuevo presupuesto", icon: FileText, id: "quick-action-new-budget" },
  { to: "/clientes?nuevo=1", label: "Nuevo cliente", icon: UserPlus, id: "quick-action-new-client" },
  { to: "/servicios?nuevo=1", label: "Registrar servicio", icon: Wrench, id: "quick-action-new-service" },
  { to: "/asistente?voz=1", label: "Asistente IA por voz", icon: Bot, id: "quick-action-ai" },
];

function Onboarding({ d, userId }: { d: DashboardData; userId: string }) {
  const key = `gf-onboarding-hidden-${userId}`;
  const [hidden, setHidden] = useState(() => localStorage.getItem(key) === "1");
  const steps = [
    { done: d.clients_count > 0, title: "Registra tu primer cliente", text: "Nombre y teléfono son suficientes.", to: "/clientes?nuevo=1", cta: "Añadir cliente", id: "client" },
    { done: d.budgets_count > 0, title: "Crea tu primer presupuesto", text: "Añade materiales y horas; el total se calcula solo.", to: "/presupuestos/nuevo", cta: "Crear presupuesto", id: "budget" },
    { done: d.services_count > 0, title: "Añade un servicio a la agenda", text: "Programa la visita con fecha y hora.", to: "/servicios?nuevo=1", cta: "Programar servicio", id: "service" },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;
  if (hidden) return null;
  return (
    <section className="mb-5 rounded-2xl border border-[#BFE6D5] bg-white p-4 sm:p-5" data-testid="onboarding-panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-heading text-base font-semibold text-ink">{allDone ? "¡Todo listo! Ya dominas lo básico" : "Primeros pasos en GestioFlow"}</p>
          <p className="text-sm text-ink-muted">{allDone ? "Este panel se actualiza con tus datos reales: ingresos, cobros pendientes y avisos." : `${doneCount} de 4 completados · en menos de 5 minutos`}</p>
        </div>
        <button onClick={() => { localStorage.setItem(key, "1"); setHidden(true); }} className="grid size-8 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-page" aria-label="Ocultar primeros pasos" data-testid="onboarding-dismiss"><X className="size-4" /></button>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-page"><div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${((doneCount + (allDone ? 1 : 0)) / 4) * 100}%` }} /></div>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.id} className={cn("flex flex-col rounded-xl border p-3", s.done ? "border-[#BFE6D5] bg-brand-subtle" : "border-line bg-page/50")} data-testid={`onboarding-step-${s.id}`}>
            <div className="flex items-center gap-2">
              {s.done ? <CheckCircle2 className="size-5 shrink-0 text-brand" /> : <span className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-brand text-[10px] font-bold text-brand">{i + 1}</span>}
              <p className={cn("text-sm font-semibold", s.done ? "text-ink-muted line-through" : "text-ink")}>{s.title}</p>
            </div>
            <p className="mt-1 flex-1 pl-7 text-xs text-ink-muted">{s.text}</p>
            {!s.done && <Link to={s.to} className={cn(buttonVariants({ size: "sm" }), "mt-2 ml-7 self-start")} data-testid={`onboarding-cta-${s.id}`}>{s.cta}</Link>}
          </li>
        ))}
        <li className={cn("flex flex-col rounded-xl border p-3", allDone ? "border-[#BFE6D5] bg-brand-subtle" : "border-line bg-page/50")} data-testid="onboarding-step-dashboard">
          <div className="flex items-center gap-2">
            {allDone ? <CheckCircle2 className="size-5 shrink-0 text-brand" /> : <span className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-brand text-[10px] font-bold text-brand">4</span>}
            <p className="text-sm font-semibold text-ink">Consulta tu panel</p>
          </div>
          <p className="mt-1 pl-7 text-xs text-ink-muted">Aquí verás ingresos del mes, cobros pendientes, presupuestos por responder y tu próxima agenda.</p>
        </li>
      </ol>
    </section>
  );
}

export default function Dashboard() {
  const { data: me } = useMe();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => apiGet<DashboardData>("/dashboard") });
  const fu = useQuery({ queryKey: ["followups"], queryFn: () => apiGet<FollowUp[]>("/followups") });
  const d = q.isError ? undefined : q.data;
  const dash = (v: number | undefined, fmt: (n: number) => string) => (v === undefined ? "—" : fmt(v));

  return (
    <div>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{d ? fmtDate(d.today) : "Panel"}</p>
        <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl" data-testid="page-title">Hola{me ? `, ${me.name.split(" ")[0]}` : ""} 👋</h1>
        <p className="mt-1 text-sm text-ink-muted">Así va tu negocio este mes.</p>
      </div>

      {d && <Onboarding d={d} userId={me?.id ?? ""} />}

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {QUICK.map(({ to, label, icon: Icon, id }) => (
          <Link key={to} to={to} className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink shadow-sm transition-[background-color,transform] hover:bg-brand-subtle active:scale-[0.97]" data-testid={id}>
            <Icon className="size-4 text-brand" />{label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="dark" label="Ingresos del mes" value={dash(d?.month_revenue, eur)} hint="Cobros recibidos" icon={<Euro className="size-4" />} testId="kpi-month-revenue" />
        <StatCard label="Cobros pendientes" value={dash(d?.pending_payments, eur)} hint={d ? `${d.pending_payments_count} servicios por cobrar` : undefined} icon={<Clock className="size-4" />} testId="kpi-pending-payments" />
        <StatCard label="Presupuestos pendientes" value={dash(d?.pending_budgets_count, String)} hint={d ? `${eur(d.pending_budgets_amount)} por aceptar` : undefined} icon={<FileText className="size-4" />} testId="kpi-pending-budgets" />
        <StatCard tone="brand" label="Servicios completados" value={dash(d?.completed_services_month, String)} hint="Este mes" icon={<CheckCircle2 className="size-4" />} testId="kpi-completed-services" />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <Panel
            title="Presupuestos sin respuesta"
            testId="dashboard-followups-panel"
            action={<Link to="/seguimiento" className="text-sm font-semibold text-brand" data-testid="dashboard-followups-link">Ver todos</Link>}
          >
            {fu.data && fu.data.length > 0 ? (
              <ul className="space-y-2">
                {fu.data.slice(0, 4).map((f) => (
                  <li key={f.budget_id} className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3" data-testid={`dashboard-followup-${f.budget_id}`}>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink"><BellRing className="size-4 shrink-0 text-amber-500" />{f.client_name} · {eur(f.total)}</p>
                      <p className="truncate text-xs text-ink-muted">{f.number} · sin respuesta desde hace {f.days_waiting} días</p>
                    </div>
                    <Link to="/seguimiento" className={cn(buttonVariants({ size: "sm" }), "shrink-0")}>Recordar</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-sm text-ink-muted" data-testid="dashboard-no-followups"><CheckCircle2 className="size-4 text-brand" />Todo al día: no hay presupuestos esperando seguimiento.</p>
            )}
          </Panel>

          <Panel title="Próximos servicios" testId="dashboard-upcoming-panel" action={<Link to="/servicios" className="text-sm font-semibold text-brand">Ver agenda</Link>}>
            {d && d.upcoming_services.length > 0 ? (
              <ul className="divide-y divide-line">
                {d.upcoming_services.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3" data-testid={`upcoming-service-${s.id}`}>
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-subtle text-brand"><CalendarClock className="size-5" /></span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{s.client_name}</p>
                        <p className="truncate text-xs text-ink-muted">{fmtDate(s.date)}{s.time ? ` · ${s.time}` : ""} · {s.description}</p>
                      </div>
                    </div>
                    <ServiceBadge status={s.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={<CalendarClock className="size-5" />} title="Sin servicios programados" text="Registra tu próxima visita o instalación para verla aquí."
                action={<Link to="/servicios?nuevo=1" className={buttonVariants({ size: "sm" })}><Plus className="size-4" />Registrar servicio</Link>} />
            )}
          </Panel>
        </div>

        <Panel title="Actividad reciente" className="lg:col-span-4" testId="dashboard-activity-panel">
          {d && d.recent_activity.length > 0 ? (
            <ol className="relative space-y-4 border-l border-line pl-4">
              {d.recent_activity.map((a) => (
                <li key={a.id} className="relative" data-testid={`activity-${a.id}`}>
                  <span className="absolute -left-[21px] top-1 size-2.5 rounded-full bg-brand ring-4 ring-white" />
                  <p className="text-sm text-ink">{a.message}</p>
                  <p className="text-xs text-ink-muted">{fmtDateTime(a.created_at)}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="flex items-center gap-2 text-sm text-ink-muted"><ActivityIcon className="size-4" />Aún no hay actividad.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
