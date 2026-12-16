import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, FileText, Mail, MapPin, MessageCircle, Pencil, Phone, Plus, Trash2, Wrench } from "lucide-react";
import { ClientFormDialog } from "@/components/ClientFormDialog";
import { ServiceFormDialog } from "@/components/ServiceFormDialog";
import { BudgetBadge, EmptyState, PaidBadge, Panel, ServiceBadge, StatCard } from "@/components/shared";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiDelete, apiGet } from "@/lib/api";
import { errMsg, eur, fmtDate } from "@/lib/format";
import type { ClientHistory } from "@/lib/types";

export default function ClientDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [svc, setSvc] = useState(false);
  const q = useQuery({ queryKey: ["client", id], queryFn: () => apiGet<ClientHistory>(`/clients/${id}`) });
  const remove = useMutation({
    mutationFn: () => apiDelete(`/clients/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["clients"] }); toast.success("Cliente eliminado"); nav("/clientes"); },
    onError: (e) => toast.error(errMsg(e)),
  });

  const h = q.isError ? undefined : q.data;
  const c = h?.client;
  const phoneDigits = (c?.phone ?? "").replace(/\D/g, "");
  const wa = phoneDigits ? `https://wa.me/${phoneDigits.length === 9 ? "34" + phoneDigits : phoneDigits}` : null;

  return (
    <div>
      <Link to="/clientes" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink" data-testid="back-to-clients"><ArrowLeft className="size-4" />Clientes</Link>
      {q.isError && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700" data-testid="client-error">{errMsg(q.error, "No se pudo cargar el cliente")}</p>}
      {c && (
        <>
          <div className="mb-5 rounded-2xl border border-line bg-white p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-dark font-heading text-xl font-bold text-white">{c.name.slice(0, 1).toUpperCase()}</span>
                <div>
                  <h1 className="text-2xl font-bold text-ink" data-testid="client-detail-name">{c.name}</h1>
                  {c.nif && <p className="text-sm text-ink-muted">NIF/CIF: {c.nif}</p>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setEdit(true)} data-testid="client-edit-button"><Pencil className="size-4" />Editar</Button>
                <Button variant="outline" size="sm" className="text-red-700" onClick={() => setDel(true)} data-testid="client-delete-button"><Trash2 className="size-4" />Eliminar</Button>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              {c.phone && <a href={`tel:${c.phone}`} className="flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-ink" data-testid="client-call-link"><Phone className="size-4 text-brand" />{c.phone}</a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-ink" data-testid="client-whatsapp-link"><MessageCircle className="size-4 text-brand" />WhatsApp</a>}
              {c.email && <a href={`mailto:${c.email}`} className="flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-ink" data-testid="client-email-link"><Mail className="size-4 text-brand" />{c.email}</a>}
              {c.address && <span className="flex items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-ink"><MapPin className="size-4 text-brand" />{c.address}</span>}
            </div>
            {c.notes && <p className="mt-4 rounded-xl bg-brand-subtle p-3 text-sm text-ink">{c.notes}</p>}
          </div>

          <div className="mb-5 grid grid-cols-3 gap-3">
            <StatCard label="Facturado" value={eur(h.total_billed)} icon={<FileText className="size-4" />} testId="client-total-billed" />
            <StatCard label="Por cobrar" value={eur(h.total_pending)} icon={<Wrench className="size-4" />} testId="client-total-pending" />
            <StatCard tone="brand" label="Presupuestos" value={String(h.budgets.length)} icon={<FileText className="size-4" />} testId="client-budget-count" />
          </div>

          <div className="mb-3 flex flex-wrap gap-2">
            <Link to={`/presupuestos/nuevo?cliente=${c.id}`} className={buttonVariants({ size: "sm" })} data-testid="client-new-budget-button"><Plus className="size-4" />Presupuesto</Link>
            <Button size="sm" variant="outline" onClick={() => setSvc(true)} data-testid="client-new-service-button"><Plus className="size-4" />Servicio</Button>
          </div>

          <Tabs defaultValue="budgets">
            <TabsList>
              <TabsTrigger value="budgets" data-testid="client-tab-budgets">Presupuestos ({h.budgets.length})</TabsTrigger>
              <TabsTrigger value="services" data-testid="client-tab-services">Servicios ({h.services.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="budgets" className="mt-3">
              {h.budgets.length === 0 ? <EmptyState icon={<FileText className="size-5" />} title="Sin presupuestos" text="Crea el primer presupuesto para este cliente." /> : (
                <Panel className="p-0 sm:p-0">
                  <ul className="divide-y divide-line">
                    {h.budgets.map((b) => (
                      <li key={b.id}>
                        <Link to={`/presupuestos/${b.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-page/60" data-testid={`client-budget-${b.id}`}>
                          <div className="min-w-0"><p className="truncate font-semibold text-ink">{b.title}</p><p className="text-xs text-ink-muted">{b.number} · {fmtDate(b.issue_date)}</p></div>
                          <div className="flex shrink-0 items-center gap-3"><span className="tabular font-semibold">{eur(b.totals.total)}</span><BudgetBadge status={b.status} /></div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </TabsContent>
            <TabsContent value="services" className="mt-3">
              {h.services.length === 0 ? <EmptyState icon={<Wrench className="size-5" />} title="Sin servicios" text="Registra los trabajos realizados o programados." /> : (
                <Panel className="p-0 sm:p-0">
                  <ul className="divide-y divide-line">
                    {h.services.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-3 p-4" data-testid={`client-service-${s.id}`}>
                        <div className="min-w-0"><p className="truncate font-semibold text-ink">{s.description}</p><p className="text-xs text-ink-muted">{fmtDate(s.date)}</p></div>
                        <div className="flex shrink-0 flex-col items-end gap-1"><span className="tabular font-semibold">{eur(s.price)}</span><div className="flex gap-1"><ServiceBadge status={s.status} /><PaidBadge paid={s.payment_status === "cobrado"} /></div></div>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </TabsContent>
          </Tabs>

          <ClientFormDialog open={edit} onOpenChange={setEdit} client={c} />
          <ServiceFormDialog open={svc} onOpenChange={setSvc} defaultClientId={c.id} />
          <Dialog open={del} onOpenChange={setDel}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>¿Eliminar a {c.name}?</DialogTitle>
                <DialogDescription>Se borrarán sus datos de contacto. Los presupuestos y servicios existentes se conservan en tu historial.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDel(false)}>Cancelar</Button>
                <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending} data-testid="client-delete-confirm">Eliminar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
      {q.isLoading && <div className="h-48 animate-pulse rounded-2xl bg-white" />}
    </div>
  );
}
