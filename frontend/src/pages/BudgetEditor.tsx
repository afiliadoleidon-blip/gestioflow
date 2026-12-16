import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Plus, Sparkles, Trash2, UserPlus } from "lucide-react";
import { ClientFormDialog } from "@/components/ClientFormDialog";
import { MaterialsEditor } from "@/components/MaterialsEditor";
import { VoiceButton } from "@/components/VoiceButton";
import { Field, NativeSelect, Panel } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { addDays, errMsg, eur, localToday, materialsTotal, round2 } from "@/lib/format";
import { useClients, useMe } from "@/lib/hooks";
import type { AIDraft, Budget, BudgetIn } from "@/lib/types";

const VAT_OPTIONS = [21, 10, 4, 0];

function blank(clientId: string, vat: number, rate: number, validity: number): BudgetIn {
  const today = localToday();
  return {
    client_id: clientId, title: "", description: "", materials: [], labor_hours: 0, labor_rate: rate,
    additional_costs: [], discount_percent: 0, vat_percent: vat, issue_date: today, valid_until: addDays(today, validity), notes: "",
  };
}

export default function BudgetEditor() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const qc = useQueryClient();
  const loc = useLocation();
  const [params] = useSearchParams();
  const { data: me } = useMe();
  const { data: clients = [] } = useClients();
  const existing = useQuery({ queryKey: ["budget", id], queryFn: () => apiGet<Budget>(`/budgets/${id}`), enabled: editing });
  const [form, setForm] = useState<BudgetIn | null>(null);
  const [newClient, setNewClient] = useState(false);

  // Initialise the form once its sources are ready (edit: loaded budget; new: profile defaults + optional AI draft).
  if (!form) {
    if (editing && existing.data) setForm({ ...existing.data });
    else if (!editing && me) {
      const b = blank(params.get("cliente") ?? "", me.default_vat, me.labor_rate, me.budget_validity_days);
      const draft = (loc.state as { draft?: AIDraft } | null)?.draft;
      setForm(draft ? { ...b, title: draft.title, description: draft.description, materials: draft.materials, labor_hours: draft.labor_hours, notes: draft.notes } : b);
    }
  }

  const totals = useMemo(() => {
    if (!form) return null;
    const materials = materialsTotal(form.materials);
    const labor = form.labor_hours * form.labor_rate;
    const additional = form.additional_costs.reduce((s, c) => s + (c.amount || 0), 0);
    const subtotal = materials + labor + additional;
    const discount = (subtotal * form.discount_percent) / 100;
    const base = subtotal - discount;
    const vat = (base * form.vat_percent) / 100;
    return { materials, labor, additional, subtotal, discount, base, vat, total: round2(base + vat) };
  }, [form]);

  const save = useMutation({
    mutationFn: (body: BudgetIn) => (editing ? apiPut<Budget>(`/budgets/${id}`, body) : apiPost<Budget>("/budgets", body)),
    onSuccess: (b) => {
      qc.invalidateQueries({ queryKey: ["budgets"] });
      qc.invalidateQueries({ queryKey: ["budget", b.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(editing ? "Presupuesto actualizado" : `Presupuesto ${b.number} guardado`);
      nav(`/presupuestos/${b.id}`, { replace: true });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const suggest = useMutation({
    mutationFn: (description: string) => apiPost<AIDraft>("/ai/budget-draft", { description }),
    onSuccess: (d) => {
      setForm((f) => f && {
        ...f,
        title: f.title || d.title,
        description: f.description || d.description,
        materials: [...f.materials.filter((m) => m.description.trim()), ...d.materials],
        labor_hours: f.labor_hours || d.labor_hours,
      });
      toast.success(`La IA ha sugerido ${d.materials.length} materiales. Revisa cantidades y precios.`);
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  if (!form || !totals) return <div className="h-64 animate-pulse rounded-2xl bg-white" />;

  const set = (patch: Partial<BudgetIn>) => setForm({ ...form, ...patch });
  const num = (v: string) => (v === "" ? 0 : Number(v.replace(",", ".")));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.client_id) return toast.error("Selecciona un cliente");
    if (form.title.trim().length < 2) return toast.error("Indica el concepto del presupuesto");
    if (form.valid_until < form.issue_date) return toast.error("La fecha de validez debe ser posterior a la de emisión");
    const bad = form.materials.find((m) => m.description.trim() && (m.quantity < 0 || m.unit_price < 0 || Number.isNaN(m.quantity) || Number.isNaN(m.unit_price)));
    if (bad) return toast.error(`Revisa cantidad y precio de «${bad.description}»`);
    save.mutate({
      ...form,
      materials: form.materials.filter((m) => m.description.trim()),
      additional_costs: form.additional_costs.filter((c) => c.description.trim()),
    });
  };

  const aiSuggest = () => {
    const text = `${form.title}. ${form.description}`.trim();
    if (text.length < 8) return toast.error("Escribe o dicta primero una descripción del trabajo");
    suggest.mutate(text);
  };

  return (
    <form onSubmit={submit} data-testid="budget-editor-form">
      <Link to={editing ? `/presupuestos/${id}` : "/presupuestos"} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-ink"><ArrowLeft className="size-4" />Volver</Link>
      <h1 className="mb-5 text-2xl font-bold text-ink sm:text-3xl" data-testid="page-title">{editing ? `Editar ${existing.data?.number ?? ""}` : "Nuevo presupuesto"}</h1>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <Panel title="Cliente y trabajo">
            <div className="space-y-4">
              <Field label="Cliente *" htmlFor="b-client">
                <div className="flex gap-2">
                  <NativeSelect id="b-client" value={form.client_id} onChange={(e) => set({ client_id: e.target.value })} data-testid="budget-client-select">
                    <option value="">Selecciona un cliente…</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </NativeSelect>
                  <Button type="button" variant="outline" className="h-10 shrink-0" onClick={() => setNewClient(true)} data-testid="budget-new-client-button"><UserPlus className="size-4" /><span className="hidden sm:inline">Nuevo</span></Button>
                </div>
              </Field>
              <Field label="Concepto *" htmlFor="b-title">
                <Input id="b-title" placeholder="p. ej. Sustitución de termo eléctrico" value={form.title} onChange={(e) => set({ title: e.target.value })} data-testid="budget-title-input" />
              </Field>
              <Field label="Descripción del servicio" htmlFor="b-desc">
                <Textarea id="b-desc" rows={4} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Describe el alcance del trabajo…" data-testid="budget-description-input" />
              </Field>
              <div className="flex flex-wrap gap-2">
                <VoiceButton testId="budget-voice-button" onText={(t) => setForm((f) => f && { ...f, description: `${f.description}${f.description ? " " : ""}${t}` })} />
                <Button type="button" variant="secondary" className="h-10" onClick={aiSuggest} disabled={suggest.isPending} data-testid="budget-ai-suggest-button">
                  <Sparkles className="size-4" />{suggest.isPending ? "Pensando…" : "Sugerir materiales con IA"}
                </Button>
              </div>
            </div>
          </Panel>

          <Panel title="Materiales">
            <MaterialsEditor prefix="budget-material" value={form.materials} onChange={(materials) => set({ materials })} />
          </Panel>

          <Panel title="Mano de obra y costes adicionales">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Horas" htmlFor="b-hours"><Input id="b-hours" inputMode="decimal" value={String(form.labor_hours)} onChange={(e) => set({ labor_hours: num(e.target.value) })} data-testid="budget-labor-hours-input" /></Field>
              <Field label="Tarifa (€/h)" htmlFor="b-rate"><Input id="b-rate" inputMode="decimal" value={String(form.labor_rate)} onChange={(e) => set({ labor_rate: num(e.target.value) })} data-testid="budget-labor-rate-input" /></Field>
            </div>
            <div className="mt-4 space-y-2">
              {form.additional_costs.map((c, i) => (
                <div key={i} className="flex gap-2" data-testid={`budget-extra-row-${i}`}>
                  <Input placeholder="Desplazamiento, urgencia, boletín…" value={c.description} onChange={(e) => set({ additional_costs: form.additional_costs.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} data-testid={`budget-extra-description-${i}`} />
                  <Input className="w-28" inputMode="decimal" aria-label="Importe (€)" value={String(c.amount)} onChange={(e) => set({ additional_costs: form.additional_costs.map((x, j) => (j === i ? { ...x, amount: num(e.target.value) } : x)) })} data-testid={`budget-extra-amount-${i}`} />
                  <Button type="button" variant="ghost" size="icon" aria-label="Eliminar coste" onClick={() => set({ additional_costs: form.additional_costs.filter((_, j) => j !== i) })}><Trash2 className="size-4 text-red-600" /></Button>
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => set({ additional_costs: [...form.additional_costs, { description: "", amount: 0 }] })} data-testid="budget-extra-add-button"><Plus className="size-4" />Añadir coste adicional</Button>
            </div>
          </Panel>

          <Panel title="Condiciones">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Fecha de emisión" htmlFor="b-issue"><Input id="b-issue" type="date" value={form.issue_date} onChange={(e) => set({ issue_date: e.target.value })} data-testid="budget-issue-date-input" /></Field>
              <Field label="Válido hasta" htmlFor="b-valid"><Input id="b-valid" type="date" value={form.valid_until} onChange={(e) => set({ valid_until: e.target.value })} data-testid="budget-valid-until-input" /></Field>
            </div>
            <div className="mt-4">
              <Field label="Observaciones (aparecen en el PDF)" htmlFor="b-notes"><Textarea id="b-notes" rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} data-testid="budget-notes-input" /></Field>
            </div>
          </Panel>
        </div>

        <div className="lg:col-span-4">
          <div className="space-y-4 rounded-2xl bg-brand-dark p-5 text-white lg:sticky lg:top-20" data-testid="budget-totals-panel">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-light">Resumen</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Descuento (%)" htmlFor="b-disc">
                <Input id="b-disc" inputMode="decimal" className="border-white/15 bg-white/10 text-white" value={String(form.discount_percent)} onChange={(e) => set({ discount_percent: Math.min(100, num(e.target.value)) })} data-testid="budget-discount-input" />
              </Field>
              <Field label="IVA (%)" htmlFor="b-vat">
                <select id="b-vat" className="h-8 w-full rounded-lg border border-white/15 bg-white/10 px-2 text-sm text-white" value={String(form.vat_percent)} onChange={(e) => set({ vat_percent: Number(e.target.value) })} data-testid="budget-vat-select">
                  {[...new Set([form.vat_percent, ...VAT_OPTIONS])].map((v) => <option key={v} value={v} className="text-ink">{v}%</option>)}
                </select>
              </Field>
            </div>
            <dl className="space-y-1.5 text-sm [&_label]:text-white">
              {[["Materiales", totals.materials], ["Mano de obra", totals.labor], ["Costes adicionales", totals.additional], ["Subtotal", totals.subtotal]].map(([k, v]) => (
                <div key={k as string} className="flex justify-between text-brand-light/90"><dt>{k}</dt><dd className="tabular">{eur(v as number)}</dd></div>
              ))}
              {totals.discount > 0 && <div className="flex justify-between text-amber-300"><dt>Descuento</dt><dd className="tabular">-{eur(totals.discount)}</dd></div>}
              <div className="flex justify-between text-brand-light/90"><dt>Base imponible</dt><dd className="tabular" data-testid="budget-base-value">{eur(totals.base)}</dd></div>
              <div className="flex justify-between text-brand-light/90"><dt>IVA ({form.vat_percent}%)</dt><dd className="tabular" data-testid="budget-vat-value">{eur(totals.vat)}</dd></div>
            </dl>
            <div className="flex items-end justify-between border-t border-white/15 pt-3">
              <span className="text-sm text-brand-light">Total</span>
              <span className="tabular font-heading text-3xl font-bold" data-testid="budget-total-value">{eur(totals.total)}</span>
            </div>
            <Button type="submit" className="h-12 w-full text-base active:scale-[0.98]" disabled={save.isPending} data-testid="budget-save-button">
              {save.isPending ? "Guardando…" : editing ? "Guardar cambios" : "Guardar presupuesto"}
            </Button>
          </div>
        </div>
      </div>
      <ClientFormDialog open={newClient} onOpenChange={setNewClient} onSaved={(c) => setForm((f) => f && { ...f, client_id: c.id })} />
    </form>
  );
}
