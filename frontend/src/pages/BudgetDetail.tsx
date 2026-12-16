import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Copy, Download, Link2, Mail, MessageCircle, Pencil, Sparkles, Trash2, Wrench } from "lucide-react";
import { BudgetBadge, NativeSelect, Panel } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { BUDGET_STATUS, errMsg, eur, fmtDate, fmtDateTime } from "@/lib/format";
import type { AIMessageOut, Budget, BudgetStatus, Service, ShareOut } from "@/lib/types";

export default function BudgetDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [del, setDel] = useState(false);
  const [aiMsg, setAiMsg] = useState("");
  const q = useQuery({ queryKey: ["budget", id], queryFn: () => apiGet<Budget>(`/budgets/${id}`) });
  const share = useQuery({ queryKey: ["budget-share", id], queryFn: () => apiGet<ShareOut>(`/budgets/${id}/share`), enabled: !!q.data });

  const refresh = (b?: Budget) => {
    if (b) qc.setQueryData(["budget", id], b);
    ["budgets", "dashboard", "followups", "client"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  };
  const status = useMutation({
    mutationFn: (s: BudgetStatus) => apiPatch<Budget>(`/budgets/${id}/status`, { status: s }),
    onSuccess: (b) => { refresh(b); toast.success(`Estado: ${BUDGET_STATUS[b.status].label}`); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const email = useMutation({
    mutationFn: () => apiPost<Budget>(`/budgets/${id}/send-email`),
    onSuccess: (b) => { refresh(b); toast.success("Presupuesto enviado por email al cliente"); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const dup = useMutation({
    mutationFn: () => apiPost<Budget>(`/budgets/${id}/duplicate`),
    onSuccess: (b) => { refresh(); toast.success(`Duplicado como ${b.number}`); nav(`/presupuestos/${b.id}`); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const toService = useMutation({
    mutationFn: () => apiPost<Service>(`/budgets/${id}/to-service`),
    onSuccess: () => { refresh(); qc.invalidateQueries({ queryKey: ["budget", id] }); qc.invalidateQueries({ queryKey: ["services"] }); toast.success("Servicio programado a partir del presupuesto"); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const remove = useMutation({
    mutationFn: () => apiDelete(`/budgets/${id}`),
    onSuccess: () => { refresh(); toast.success("Presupuesto eliminado"); nav("/presupuestos"); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const ai = useMutation({
    mutationFn: () => apiPost<AIMessageOut>("/ai/message", { purpose: q.data?.status === "aceptado" ? "aceptacion" : q.data?.status === "enviado" ? "seguimiento" : "envio", budget_id: id }),
    onSuccess: (r) => setAiMsg(r.message),
    onError: (e) => toast.error(errMsg(e)),
  });

  const b = q.isError ? undefined : q.data;
  if (q.isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
  if (!b) return <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700" data-testid="budget-error">{errMsg(q.error, "No se pudo cargar el presupuesto")}</p>;

  const openWhatsApp = () => {
    const url = share.data?.whatsapp_url;
    if (!url) return toast.error("El cliente no tiene teléfono. Añádelo en su ficha.");
    window.open(url, "_blank", "noopener");
    if (b.status === "borrador") status.mutate("enviado");
  };
  const copyLink = async () => {
    if (!share.data) return;
    await navigator.clipboard.writeText(share.data.pdf_url).catch(() => undefined);
    toast.success("Enlace del PDF copiado");
  };
  const t = b.totals;

  return (
    <div>
      <Link to="/presupuestos" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink" data-testid="back-to-budgets"><ArrowLeft className="size-4" />Presupuestos</Link>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><span className="font-mono text-sm text-ink-muted" data-testid="budget-number">{b.number}</span><BudgetBadge status={b.status} testId="budget-detail-status" /></div>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl" data-testid="page-title">{b.title}</h1>
          <p className="text-sm text-ink-muted">
            <Link to={`/clientes/${b.client_id}`} className="font-medium text-brand">{b.client_name}</Link> · Emitido {fmtDate(b.issue_date)} · Válido hasta {fmtDate(b.valid_until)}
          </p>
          {b.sent_at && <p className="text-xs text-ink-muted">Enviado el {fmtDateTime(b.sent_at)}</p>}
        </div>
        <div className="w-full sm:w-48">
          <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="status-select">Cambiar estado</label>
          <NativeSelect id="status-select" value={b.status} onChange={(e) => status.mutate(e.target.value as BudgetStatus)} data-testid="budget-status-select">
            {(Object.keys(BUDGET_STATUS) as BudgetStatus[]).map((s) => <option key={s} value={s}>{BUDGET_STATUS[s].label}</option>)}
          </NativeSelect>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <a href={`/api/budgets/${b.id}/pdf`} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.98]" data-testid="budget-pdf-button"><Download className="size-4" />PDF</a>
        <Button className="h-11 bg-[#25D366] text-white hover:bg-[#1EBE5A]" onClick={openWhatsApp} data-testid="budget-whatsapp-button"><MessageCircle className="size-4" />WhatsApp</Button>
        <Button variant="outline" className="h-11" onClick={() => email.mutate()} disabled={email.isPending} data-testid="budget-email-button"><Mail className="size-4" />{email.isPending ? "Enviando…" : "Email"}</Button>
        <Button variant="outline" className="h-11" onClick={copyLink} data-testid="budget-copy-link-button"><Link2 className="size-4" />Copiar enlace</Button>
        <Link to={`/presupuestos/${b.id}/editar`} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-brand-subtle" data-testid="budget-edit-button"><Pencil className="size-4" />Editar</Link>
        <Button variant="outline" className="h-11" onClick={() => dup.mutate()} disabled={dup.isPending} data-testid="budget-duplicate-button"><Copy className="size-4" />Duplicar</Button>
        {!b.service_id && (b.status === "aceptado" || b.status === "enviado") && (
          <Button variant="secondary" className="h-11" onClick={() => toService.mutate()} disabled={toService.isPending} data-testid="budget-to-service-button"><Wrench className="size-4" />Programar servicio</Button>
        )}
        <Button variant="ghost" className="h-11 text-red-700" onClick={() => setDel(true)} data-testid="budget-delete-button"><Trash2 className="size-4" />Eliminar</Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {b.description && <Panel title="Descripción"><p className="whitespace-pre-line text-sm leading-relaxed text-ink">{b.description}</p></Panel>}
          <Panel title="Partidas" className="overflow-hidden">
            <div className="-mx-4 overflow-x-auto sm:-mx-5">
              <table className="w-full min-w-[480px] text-sm" data-testid="budget-lines-table">
                <thead><tr className="bg-brand-subtle text-left text-xs uppercase tracking-wider text-ink-muted"><th className="px-4 py-2 sm:px-5">Concepto</th><th className="px-2 py-2 text-right">Cant.</th><th className="px-2 py-2 text-right">Precio</th><th className="px-4 py-2 text-right sm:px-5">Importe</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {b.materials.map((m, i) => (
                    <tr key={i}><td className="px-4 py-2.5 sm:px-5">{m.description}</td><td className="tabular px-2 text-right">{m.quantity} {m.unit}</td><td className="tabular px-2 text-right">{eur(m.unit_price)}</td><td className="tabular px-4 text-right font-medium sm:px-5">{eur(m.quantity * m.unit_price)}</td></tr>
                  ))}
                  {b.labor_hours > 0 && <tr><td className="px-4 py-2.5 sm:px-5">Mano de obra</td><td className="tabular px-2 text-right">{b.labor_hours} h</td><td className="tabular px-2 text-right">{eur(b.labor_rate)}</td><td className="tabular px-4 text-right font-medium sm:px-5">{eur(t.labor_total)}</td></tr>}
                  {b.additional_costs.map((c, i) => (
                    <tr key={`a${i}`}><td className="px-4 py-2.5 sm:px-5">{c.description}</td><td className="px-2 text-right">1</td><td className="tabular px-2 text-right">{eur(c.amount)}</td><td className="tabular px-4 text-right font-medium sm:px-5">{eur(c.amount)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel title="Mensaje para el cliente" testId="budget-ai-message-panel" action={
            <Button size="sm" variant="secondary" onClick={() => ai.mutate()} disabled={ai.isPending} data-testid="budget-ai-message-button"><Sparkles className="size-4" />{ai.isPending ? "Redactando…" : "Redactar con IA"}</Button>
          }>
            <Textarea rows={5} value={aiMsg || share.data?.message || ""} onChange={(e) => setAiMsg(e.target.value)} data-testid="budget-message-textarea" />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(aiMsg || share.data?.message || "").catch(() => undefined); toast.success("Mensaje copiado"); }} data-testid="budget-message-copy"><Copy className="size-4" />Copiar</Button>
              {share.data?.whatsapp_url && (
                <Button size="sm" variant="outline" onClick={() => {
                  const phone = new URL(share.data!.whatsapp_url!).pathname.slice(1);
                  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(aiMsg || share.data!.message)}`, "_blank", "noopener");
                }} data-testid="budget-message-whatsapp"><MessageCircle className="size-4" />Enviar por WhatsApp</Button>
              )}
            </div>
          </Panel>
        </div>
        <div className="lg:col-span-4">
          <div className="rounded-2xl bg-brand-dark p-5 text-white" data-testid="budget-detail-totals">
            <dl className="space-y-1.5 text-sm text-brand-light/90">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular">{eur(t.subtotal)}</dd></div>
              {t.discount_amount > 0 && <div className="flex justify-between text-amber-300"><dt>Descuento ({b.discount_percent}%)</dt><dd className="tabular">-{eur(t.discount_amount)}</dd></div>}
              <div className="flex justify-between"><dt>Base imponible</dt><dd className="tabular">{eur(t.taxable_base)}</dd></div>
              <div className="flex justify-between"><dt>IVA ({b.vat_percent}%)</dt><dd className="tabular">{eur(t.vat_amount)}</dd></div>
            </dl>
            <div className="mt-3 flex items-end justify-between border-t border-white/15 pt-3"><span className="text-sm text-brand-light">Total</span><span className="tabular font-heading text-3xl font-bold" data-testid="budget-detail-total">{eur(t.total)}</span></div>
          </div>
          {b.notes && <Panel title="Observaciones" className="mt-4"><p className="whitespace-pre-line text-sm text-ink">{b.notes}</p></Panel>}
        </div>
      </div>

      <Dialog open={del} onOpenChange={setDel}>
        <DialogContent>
          <DialogHeader><DialogTitle>¿Eliminar {b.number}?</DialogTitle><DialogDescription>Esta acción no se puede deshacer.</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setDel(false)}>Cancelar</Button><Button variant="destructive" onClick={() => remove.mutate()} data-testid="budget-delete-confirm">Eliminar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
