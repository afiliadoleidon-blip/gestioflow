import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellRing, CheckCircle2, Copy, MessageCircle, Settings, Sparkles } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost } from "@/lib/api";
import { errMsg, eur, fmtDate } from "@/lib/format";
import { useMe } from "@/lib/hooks";
import type { AIMessageOut, Budget, FollowUp } from "@/lib/types";

function FollowUpCard({ f }: { f: FollowUp }) {
  const qc = useQueryClient();
  const [text, setText] = useState(f.suggested_message);
  const done = useMutation({
    mutationFn: () => apiPost<Budget>(`/budgets/${f.budget_id}/followup-done`),
    onSuccess: () => { ["followups", "dashboard"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); toast.success("Seguimiento registrado. Te volveremos a avisar si no responde."); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const ai = useMutation({
    mutationFn: () => apiPost<AIMessageOut>("/ai/message", { purpose: "seguimiento", budget_id: f.budget_id }),
    onSuccess: (r) => setText(r.message),
    onError: (e) => toast.error(errMsg(e)),
  });
  const digits = f.whatsapp_url ? new URL(f.whatsapp_url).pathname.slice(1) : "";

  return (
    <li className="rounded-2xl border border-amber-200 bg-white p-4 sm:p-5" data-testid={`followup-card-${f.budget_id}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-2 font-semibold text-ink"><BellRing className="size-4 text-amber-500" />{f.client_name}</p>
          <p className="text-sm text-ink-muted"><Link to={`/presupuestos/${f.budget_id}`} className="font-medium text-brand">{f.number}</Link> · {f.title}</p>
        </div>
        <div className="text-right">
          <p className="tabular font-heading text-lg font-bold text-ink">{eur(f.total)}</p>
          <p className="text-xs font-semibold text-amber-700" data-testid={`followup-days-${f.budget_id}`}>Enviado el {fmtDate(f.sent_at)} · {f.days_waiting} días sin respuesta</p>
        </div>
      </div>
      <Textarea rows={4} className="mt-3" value={text} onChange={(e) => setText(e.target.value)} data-testid={`followup-message-${f.budget_id}`} />
      <div className="mt-3 flex flex-wrap gap-2">
        {digits ? (
          <Button size="sm" className="bg-[#25D366] text-white hover:bg-[#1EBE5A]" onClick={() => { window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, "_blank", "noopener"); done.mutate(); }} data-testid={`followup-whatsapp-${f.budget_id}`}>
            <MessageCircle className="size-4" />Enviar por WhatsApp
          </Button>
        ) : <span className="self-center text-xs text-ink-muted">Cliente sin teléfono</span>}
        <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(text).catch(() => undefined); toast.success("Mensaje copiado"); }} data-testid={`followup-copy-${f.budget_id}`}><Copy className="size-4" />Copiar</Button>
        <Button size="sm" variant="secondary" onClick={() => ai.mutate()} disabled={ai.isPending} data-testid={`followup-ai-${f.budget_id}`}><Sparkles className="size-4" />{ai.isPending ? "Redactando…" : "Mejorar con IA"}</Button>
        <Button size="sm" variant="ghost" onClick={() => done.mutate()} disabled={done.isPending} data-testid={`followup-done-${f.budget_id}`}><CheckCircle2 className="size-4" />Marcar como hecho</Button>
      </div>
    </li>
  );
}

export default function FollowUps() {
  const { data: me } = useMe();
  const q = useQuery({ queryKey: ["followups"], queryFn: () => apiGet<FollowUp[]>("/followups") });
  const list = q.isError ? [] : q.data ?? [];

  return (
    <div>
      <PageHeader title="Seguimiento" subtitle={me ? (me.followup_enabled ? `Presupuestos enviados hace ${me.followup_days} días o más sin respuesta.` : "Los avisos de seguimiento están desactivados.") : "Presupuestos esperando respuesta."}
        actions={<Link to="/ajustes?tab=preferencias" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink hover:bg-brand-subtle" data-testid="followup-settings-link"><Settings className="size-4" />Configurar avisos</Link>} />
      {q.isLoading ? <div className="h-40 animate-pulse rounded-2xl bg-white" /> : list.length === 0 ? (
        <EmptyState icon={<CheckCircle2 className="size-5" />} title="Todo al día" text="Cuando un presupuesto enviado pase el plazo configurado sin respuesta, aparecerá aquí con un mensaje sugerido." />
      ) : (
        <ul className="space-y-3" data-testid="followup-list">{list.map((f) => <FollowUpCard key={f.budget_id} f={f} />)}</ul>
      )}
    </div>
  );
}
