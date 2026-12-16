import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Clock, PiggyBank, Plus, Receipt, Trash2 } from "lucide-react";
import { EmptyState, Field, NativeSelect, PageHeader, Panel, StatCard } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { EXPENSE_CATEGORY, errMsg, eur, fmtDate, localToday, monthLabel } from "@/lib/format";
import type { Expense, ExpenseCategory, ExpenseIn, FinanceSummary, Service } from "@/lib/types";

export default function Finance() {
  const qc = useQueryClient();
  const [month, setMonth] = useState(localToday().slice(0, 7));
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ExpenseIn>({ concept: "", category: "materiales", amount: 0, date: localToday(), notes: "" });
  const q = useQuery({ queryKey: ["finance", month], queryFn: () => apiGet<FinanceSummary>(`/finance/summary?month=${month}`) });
  const d = q.isError ? undefined : q.data;
  const invalidate = () => ["finance", "dashboard", "services"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const addExp = useMutation({
    mutationFn: (b: ExpenseIn) => apiPost<Expense>("/expenses", b),
    onSuccess: () => { invalidate(); setOpen(false); setForm({ concept: "", category: "materiales", amount: 0, date: localToday(), notes: "" }); toast.success("Gasto registrado"); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const delExp = useMutation({ mutationFn: (id: string) => apiDelete(`/expenses/${id}`), onSuccess: () => { invalidate(); toast.success("Gasto eliminado"); } });
  const markPaid = useMutation({
    mutationFn: (s: Service) => apiPatch<Service>(`/services/${s.id}/payment`, { payment_status: "cobrado" }),
    onSuccess: (s) => { invalidate(); toast.success(`Cobro registrado: ${eur(s.price)}`); },
    onError: (e) => toast.error(errMsg(e)),
  });

  const submitExp = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.concept.trim().length < 2) return toast.error("Indica el concepto del gasto");
    if (!(form.amount > 0)) return toast.error("El importe debe ser mayor que 0");
    addExp.mutate(form);
  };

  return (
    <div>
      <PageHeader title="Finanzas" subtitle="Ingresos, gastos y beneficio estimado con tus datos reales." actions={
        <>
          <Input type="month" className="h-10 w-40 bg-white" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} data-testid="finance-month-input" />
          <Button className="h-10" onClick={() => setOpen(true)} data-testid="new-expense-button"><Plus className="size-4" />Gasto</Button>
        </>
      } />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="dark" label="Ingresos (cobrado)" value={d ? eur(d.income) : "—"} hint={d ? `Facturado: ${eur(d.billed)}` : undefined} icon={<ArrowUpRight className="size-4" />} testId="finance-income" />
        <StatCard label="Gastos" value={d ? eur(d.expenses) : "—"} icon={<ArrowDownRight className="size-4" />} testId="finance-expenses" />
        <StatCard tone="brand" label="Beneficio estimado" value={d ? eur(d.estimated_profit) : "—"} hint="Ingresos − gastos (antes de impuestos)" icon={<PiggyBank className="size-4" />} testId="finance-profit" />
        <StatCard label="Cobros pendientes" value={d ? eur(d.pending_payments) : "—"} hint="Servicios completados sin cobrar" icon={<Clock className="size-4" />} testId="finance-pending" />
      </div>

      <Panel title="Evolución mensual" className="mt-5" testId="finance-chart-panel">
        <div className="h-64">
          {d && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d.series.map((p) => ({ ...p, label: monthLabel(p.month) }))} margin={{ left: -10, right: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E6" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#4B615E" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#4B615E" }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value: number, name: string) => [eur(value), name]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="income" name="Ingresos" fill="#16866A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Gastos" fill="#102D2A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="profit" name="Beneficio" fill="#9ED8BF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Panel>

      <Tabs defaultValue="received" className="mt-5">
        <TabsList>
          <TabsTrigger value="received" data-testid="finance-tab-received">Cobros recibidos</TabsTrigger>
          <TabsTrigger value="pending" data-testid="finance-tab-pending">Pendientes</TabsTrigger>
          <TabsTrigger value="expenses" data-testid="finance-tab-expenses">Gastos</TabsTrigger>
        </TabsList>
        <TabsContent value="received" className="mt-3">
          {!d || d.received_list.length === 0 ? <EmptyState icon={<Receipt className="size-5" />} title="Sin cobros este mes" text="Marca un servicio como cobrado para verlo aquí." /> : (
            <Panel className="p-0 sm:p-0"><ul className="divide-y divide-line">
              {d.received_list.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 p-4" data-testid={`received-${s.id}`}>
                  <div className="min-w-0"><p className="truncate font-semibold text-ink">{s.client_name}</p><p className="truncate text-xs text-ink-muted">{fmtDate(s.paid_date)} · {s.description}</p></div>
                  <span className="tabular shrink-0 font-semibold text-brand">+{eur(s.price)}</span>
                </li>
              ))}
            </ul></Panel>
          )}
        </TabsContent>
        <TabsContent value="pending" className="mt-3">
          {!d || d.pending_list.length === 0 ? <EmptyState icon={<Clock className="size-5" />} title="Nada pendiente" text="No tienes servicios completados pendientes de cobro." /> : (
            <Panel className="p-0 sm:p-0"><ul className="divide-y divide-line">
              {d.pending_list.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 p-4" data-testid={`pending-${s.id}`}>
                  <div className="min-w-0"><p className="truncate font-semibold text-ink">{s.client_name}</p><p className="truncate text-xs text-ink-muted">{fmtDate(s.date)} · {s.description}</p></div>
                  <div className="flex shrink-0 items-center gap-2"><span className="tabular font-semibold">{eur(s.price)}</span>
                    <Button size="sm" variant="secondary" onClick={() => markPaid.mutate(s)} data-testid={`pending-mark-paid-${s.id}`}>Cobrado</Button></div>
                </li>
              ))}
            </ul></Panel>
          )}
        </TabsContent>
        <TabsContent value="expenses" className="mt-3">
          {d && Object.keys(d.expenses_by_category).length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {Object.entries(d.expenses_by_category).map(([k, v]) => <span key={k} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-ink ring-1 ring-line">{EXPENSE_CATEGORY[k as ExpenseCategory] ?? k}: {eur(v)}</span>)}
            </div>
          )}
          {!d || d.expenses_list.length === 0 ? <EmptyState icon={<Receipt className="size-5" />} title="Sin gastos este mes" text="Registra compras de material, combustible, herramientas o cuota de autónomos." /> : (
            <Panel className="p-0 sm:p-0"><ul className="divide-y divide-line">
              {d.expenses_list.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 p-4" data-testid={`expense-${e.id}`}>
                  <div className="min-w-0"><p className="truncate font-semibold text-ink">{e.concept}</p><p className="text-xs text-ink-muted">{fmtDate(e.date)} · {EXPENSE_CATEGORY[e.category]}</p></div>
                  <div className="flex shrink-0 items-center gap-1"><span className="tabular font-semibold text-red-700">-{eur(e.amount)}</span>
                    <Button size="icon-sm" variant="ghost" aria-label="Eliminar gasto" onClick={() => delExp.mutate(e.id)} data-testid={`expense-delete-${e.id}`}><Trash2 className="size-4 text-red-600" /></Button></div>
                </li>
              ))}
            </ul></Panel>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registrar gasto</DialogTitle></DialogHeader>
          <form className="space-y-4" onSubmit={submitExp} data-testid="expense-form">
            <Field label="Concepto *" htmlFor="e-concept"><Input id="e-concept" value={form.concept} onChange={(e) => setForm({ ...form, concept: e.target.value })} data-testid="expense-concept-input" /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Importe (€) *" htmlFor="e-amount"><Input id="e-amount" inputMode="decimal" value={form.amount ? String(form.amount) : ""} onChange={(e) => setForm({ ...form, amount: Number(e.target.value.replace(",", ".")) || 0 })} data-testid="expense-amount-input" /></Field>
              <Field label="Fecha" htmlFor="e-date"><Input id="e-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} data-testid="expense-date-input" /></Field>
            </div>
            <Field label="Categoría" htmlFor="e-cat">
              <NativeSelect id="e-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })} data-testid="expense-category-select">
                {(Object.keys(EXPENSE_CATEGORY) as ExpenseCategory[]).map((k) => <option key={k} value={k}>{EXPENSE_CATEGORY[k]}</option>)}
              </NativeSelect>
            </Field>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" disabled={addExp.isPending} data-testid="expense-save-button">Guardar gasto</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
