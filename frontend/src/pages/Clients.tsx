import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, Mail, MapPin, Phone, Plus, Search, Users } from "lucide-react";
import { ClientFormDialog } from "@/components/ClientFormDialog";
import { EmptyState, PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useClients } from "@/lib/hooks";

export default function Clients() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const { data, isLoading, isError } = useClients(q);
  const open = params.get("nuevo") === "1";
  const setOpen = (o: boolean) => setParams(o ? { nuevo: "1" } : {}, { replace: true });
  const clients = isError ? [] : data ?? [];

  return (
    <div>
      <PageHeader title="Clientes" subtitle="Tu cartera de clientes y su historial." actions={
        <Button onClick={() => setOpen(true)} className="h-10" data-testid="new-client-button"><Plus className="size-4" />Nuevo cliente</Button>
      } />
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
        <Input className="h-11 bg-white pl-9" placeholder="Buscar por nombre, teléfono, email o dirección…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="client-search-input" />
      </div>

      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : clients.length === 0 ? (
        <EmptyState icon={<Users className="size-5" />} title={q ? "Sin resultados" : "Aún no tienes clientes"} text={q ? "Prueba con otra búsqueda." : "Registra tu primer cliente para empezar a crear presupuestos."}
          action={!q && <Button onClick={() => setOpen(true)} data-testid="empty-new-client-button"><Plus className="size-4" />Nuevo cliente</Button>} />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2" data-testid="client-list">
          {clients.map((c) => (
            <li key={c.id}>
              <Link to={`/clientes/${c.id}`} className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-4 transition-[border-color,box-shadow] hover:border-brand/40 hover:shadow-sm" data-testid={`client-card-${c.id}`}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-light font-heading font-bold text-[#0E5442]">{c.name.slice(0, 1).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{c.name}</p>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-muted">
                    {c.phone && <span className="flex items-center gap-1"><Phone className="size-3" />{c.phone}</span>}
                    {c.email && <span className="flex items-center gap-1 truncate"><Mail className="size-3" />{c.email}</span>}
                    {c.address && <span className="flex items-center gap-1 truncate"><MapPin className="size-3" />{c.address}</span>}
                  </div>
                </div>
                <ChevronRight className="size-5 text-ink-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ClientFormDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
