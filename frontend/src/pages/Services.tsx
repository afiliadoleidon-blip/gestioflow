import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarClock, CheckCircle2, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { ServiceFormDialog } from "@/components/ServiceFormDialog";
import { EmptyState, PageHeader, PaidBadge, ServiceBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { apiDelete, apiGet, apiPatch } from "@/lib/api";
import { SERVICE_STATUS, addDays, errMsg, eur, fmtDate, localToday } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Service, ServiceStatus } from "@/lib/types";

type Filter = "agenda" | "" | ServiceStatus;
const FILTERS: Filter[] = ["agenda", "", "programado", "en_curso", "completado", "cancelado"];

function dayLabel(iso: string, today: string): string {
  if (iso === today) return "Hoy";
  if (iso === addDays(today, 1)) return "Mañana";
  const d = new Date(`${iso}T12:00:00`);
  const wd = d.toLocaleDateString("es-ES", { weekday: "long" });
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} · ${fmtDate(iso)}`;
}

export default function Services() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>("agenda");
  const [editing, setEditing] = useState<Service | null>(null);
  const creating = params.get("nuevo") === "1";
  const apiStatus = filter === "agenda" ? "" : filter;
  const q = useQuery({ queryKey: ["services", apiStatus], queryFn: () => apiGet<Service[]>(`/services?status=${apiStatus}`) });
  const today = localToday();
  const all = q.isError ? [] : q.data ?? [];
  const list = filter === "agenda"
    ? all.filter((s) => (s.status === "programado" || s.status === "en_curso") && s.date >= today)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    : all;
  const invalidate = () => ["services", "dashboard", "finance", "client"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const pay = useMutation({
    mutationFn: (s: Service) => apiPatch<Service>(`/services/${s.id}/payment`, { payment_status: s.payment_status === "cobrado" ? "pendiente" : "cobrado" }),
    onSuccess: (s) => { invalidate(); toast.success(s.payment_status === "cobrado" ? `Cobro registrado: ${eur(s.price)}` : "Marcado como pendiente de cobro"); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/services/${id}`),
    onSuccess: () => { invalidate(); toast.success("Servicio eliminado"); },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div>
      <PageHeader title="Agenda y servicios" subtitle="Tus próximas visitas y todos los trabajos realizados." actions={
        <Button className="h-10" onClick={() => setParams({ nuevo: "1" })} data-testid="new-service-button"><Plus className="size-4" />Registrar servicio</Button>
      } />
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <button key={f || "all"} onClick={() => setFilter(f)} data-testid={`service-filter-${f || "todos"}`}
            className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-[background-color,color]", filter === f ? "border-brand-dark bg-brand-dark text-white" : "border-line bg-white text-ink hover:bg-brand-subtle")}>
            {f === "agenda" ? "Próximos" : f ? SERVICE_STATUS[f].label : "Todos"}
          </button>
        ))}
      </div>
      {q.isLoading ? (
        <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : list.length === 0 ? (
        <EmptyState icon={<Wrench className="size-5" />} title={filter === "agenda" ? "Agenda libre" : "No hay servicios"} text={filter === "agenda" ? "No tienes visitas programadas a partir de hoy. Programa la siguiente." : "Registra una visita, instalación o reparación."}
          action={<Button onClick={() => setParams({ nuevo: "1" })} data-testid="empty-new-service-button"><Plus className="size-4" />Registrar servicio</Button>} />
      ) : (
        <ul className="space-y-2" data-testid="service-list">
          {list.map((s, i) => (
            <li key={s.id} className="rounded-2xl border border-line bg-white p-4" data-testid={`service-card-${s.id}`}>
              {filter === "agenda" && (i === 0 || list[i - 1].date !== s.date) && (
                <p className="-mx-4 -mt-4 mb-3 rounded-t-2xl border-b border-line bg-brand-subtle px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#0E5442]" data-testid={`agenda-day-${s.date}`}>{dayLabel(s.date, today)}</p>
              )}
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-subtle text-brand"><CalendarClock className="size-5" /></span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{s.client_name}</p>
                    <p className="line-clamp-2 text-sm text-ink-muted">{s.description}</p>
                    <p className="mt-1 text-xs text-ink-muted">{fmtDate(s.date)}{s.time ? ` · ${s.time}` : ""}{s.materials.length ? ` · ${s.materials.length} materiales` : ""}</p>
                  </div>
                </div>
                <span className="tabular shrink-0 font-heading text-lg font-bold text-ink">{eur(s.price)}</span>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5"><ServiceBadge status={s.status} testId={`service-status-${s.id}`} /><PaidBadge paid={s.payment_status === "cobrado"} testId={`service-paid-${s.id}`} /></div>
                <div className="flex gap-1">
                  <Button size="sm" variant={s.payment_status === "cobrado" ? "outline" : "secondary"} onClick={() => pay.mutate(s)} data-testid={`service-toggle-paid-${s.id}`}>
                    <CheckCircle2 className="size-4" />{s.payment_status === "cobrado" ? "Desmarcar cobro" : "Marcar cobrado"}
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Editar servicio" onClick={() => setEditing(s)} data-testid={`service-edit-${s.id}`}><Pencil className="size-4" /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Eliminar servicio" onClick={() => { if (confirm("¿Eliminar este servicio?")) remove.mutate(s.id); }} data-testid={`service-delete-${s.id}`}><Trash2 className="size-4 text-red-600" /></Button>
                </div>
              </div>
              {s.notes && <p className="mt-2 rounded-lg bg-page px-3 py-2 text-xs text-ink-muted">{s.notes}</p>}
            </li>
          ))}
        </ul>
      )}
      <ServiceFormDialog open={creating} onOpenChange={(o) => setParams(o ? { nuevo: "1" } : {}, { replace: true })} />
      <ServiceFormDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} service={editing} />
    </div>
  );
}
