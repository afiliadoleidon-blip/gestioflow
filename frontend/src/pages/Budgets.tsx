import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, FileText, Plus, Search } from "lucide-react";
import { BudgetBadge, EmptyState, PageHeader } from "@/components/shared";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiGet } from "@/lib/api";
import { BUDGET_STATUS, eur, fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Budget, BudgetStatus } from "@/lib/types";

const FILTERS: ("" | BudgetStatus)[] = ["", "borrador", "enviado", "aceptado", "rechazado", "caducado"];

export default function Budgets() {
  const [status, setStatus] = useState<"" | BudgetStatus>("");
  const [q, setQ] = useState("");
  const query = useQuery({
    queryKey: ["budgets", status, q],
    queryFn: () => apiGet<Budget[]>(`/budgets?status=${status}&q=${encodeURIComponent(q)}`),
  });
  const list = query.isError ? [] : query.data ?? [];

  return (
    <div>
      <PageHeader title="Presupuestos" subtitle="Crea, envía y controla el estado de tus presupuestos." actions={
        <Link to="/presupuestos/nuevo" className={cn(buttonVariants(), "h-10")} data-testid="new-budget-button"><Plus className="size-4" />Nuevo presupuesto</Link>
      } />
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
        <Input className="h-11 bg-white pl-9" placeholder="Buscar por cliente, concepto o número…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="budget-search-input" />
      </div>
      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <button key={f || "all"} onClick={() => setStatus(f)} data-testid={`budget-filter-${f || "todos"}`}
            className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-[background-color,color]",
              status === f ? "border-brand-dark bg-brand-dark text-white" : "border-line bg-white text-ink hover:bg-brand-subtle")}>
            {f ? BUDGET_STATUS[f].label : "Todos"}
          </button>
        ))}
      </div>

      {query.isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : list.length === 0 ? (
        <EmptyState icon={<FileText className="size-5" />} title="No hay presupuestos" text="Crea tu primer presupuesto o pide un borrador al asistente IA."
          action={<Link to="/presupuestos/nuevo" className={buttonVariants()} data-testid="empty-new-budget-button"><Plus className="size-4" />Nuevo presupuesto</Link>} />
      ) : (
        <ul className="space-y-2" data-testid="budget-list">
          {list.map((b) => (
            <li key={b.id}>
              <Link to={`/presupuestos/${b.id}`} className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-4 transition-[border-color,box-shadow] hover:border-brand/40 hover:shadow-sm" data-testid={`budget-card-${b.id}`}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2"><span className="font-mono text-xs text-ink-muted">{b.number}</span><BudgetBadge status={b.status} testId={`budget-status-${b.id}`} /></div>
                  <p className="mt-1 truncate font-semibold text-ink">{b.title}</p>
                  <p className="truncate text-xs text-ink-muted">{b.client_name} · {fmtDate(b.issue_date)}</p>
                </div>
                <span className="tabular shrink-0 font-heading text-lg font-bold text-ink">{eur(b.totals.total)}</span>
                <ChevronRight className="hidden size-5 text-ink-muted sm:block" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
