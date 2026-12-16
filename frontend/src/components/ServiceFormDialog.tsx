import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, NativeSelect } from "@/components/shared";
import { MaterialsEditor } from "@/components/MaterialsEditor";
import { VoiceButton } from "@/components/VoiceButton";
import { apiPost, apiPut } from "@/lib/api";
import { errMsg, eur, localToday, materialsTotal } from "@/lib/format";
import { useClients } from "@/lib/hooks";
import type { Service, ServiceIn } from "@/lib/types";

const empty = (client_id = ""): ServiceIn => ({
  client_id, description: "", date: localToday(), time: "", materials: [], labor_amount: 0, price: 0,
  status: "programado", payment_status: "pendiente", paid_date: null, notes: "",
});

export function ServiceFormDialog({ open, onOpenChange, service, defaultClientId }: {
  open: boolean; onOpenChange: (o: boolean) => void; service?: Service | null; defaultClientId?: string;
}) {
  const qc = useQueryClient();
  const { data: clients = [] } = useClients();
  const init = () => (service ? { ...service } : empty(defaultClientId));
  const [form, setForm] = useState<ServiceIn>(init);
  const [key, setKey] = useState(`${service?.id ?? "new"}-${open}`);
  if (`${service?.id ?? "new"}-${open}` !== key) {
    setKey(`${service?.id ?? "new"}-${open}`);
    setForm(init());
  }

  const save = useMutation({
    mutationFn: (body: ServiceIn) => (service ? apiPut<Service>(`/services/${service.id}`, body) : apiPost<Service>("/services", body)),
    onSuccess: () => {
      ["services", "dashboard", "finance", "client"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success(service ? "Servicio actualizado" : "Servicio registrado");
      onOpenChange(false);
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const mats = materialsTotal(form.materials);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.client_id) return toast.error("Selecciona un cliente");
    if (form.description.trim().length < 2) return toast.error("Describe el servicio");
    if (!form.price || form.price < 0) return toast.error("Indica el precio del servicio");
    save.mutate({ ...form, materials: form.materials.filter((m) => m.description.trim()) });
  };
  const num = (v: string) => (v === "" ? 0 : Number(v.replace(",", ".")));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{service ? "Editar servicio" : "Registrar servicio"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" data-testid="service-form">
          <Field label="Cliente *" htmlFor="s-client">
            <NativeSelect id="s-client" value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })} data-testid="service-client-select">
              <option value="">Selecciona un cliente…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Descripción *" htmlFor="s-desc">
            <div className="space-y-2">
              <Textarea id="s-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Avería, instalación, revisión…" data-testid="service-description-input" />
              <VoiceButton testId="service-voice-button" onText={(t) => setForm((f) => ({ ...f, description: `${f.description}${f.description ? " " : ""}${t}` }))} />
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field label="Fecha *" htmlFor="s-date">
              <Input id="s-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} data-testid="service-date-input" />
            </Field>
            <Field label="Hora" htmlFor="s-time">
              <Input id="s-time" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} data-testid="service-time-input" />
            </Field>
            <Field label="Estado" htmlFor="s-status">
              <NativeSelect id="s-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ServiceIn["status"] })} data-testid="service-status-select">
                <option value="programado">Programado</option>
                <option value="en_curso">En curso</option>
                <option value="completado">Completado</option>
                <option value="cancelado">Cancelado</option>
              </NativeSelect>
            </Field>
            <Field label="Cobro" htmlFor="s-pay">
              <NativeSelect id="s-pay" value={form.payment_status} onChange={(e) => setForm({ ...form, payment_status: e.target.value as ServiceIn["payment_status"] })} data-testid="service-payment-select">
                <option value="pendiente">Pendiente</option>
                <option value="cobrado">Cobrado</option>
              </NativeSelect>
            </Field>
          </div>
          <Field label="Materiales empleados">
            <MaterialsEditor prefix="service-material" value={form.materials} onChange={(m) => setForm({ ...form, materials: m })} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Mano de obra (€)" htmlFor="s-labor">
              <Input id="s-labor" inputMode="decimal" value={String(form.labor_amount)} onChange={(e) => setForm({ ...form, labor_amount: num(e.target.value) })} data-testid="service-labor-input" />
            </Field>
            <Field label="Precio final (€) *" htmlFor="s-price" hint={`Coste materiales: ${eur(mats)}`}>
              <Input id="s-price" inputMode="decimal" value={String(form.price)} onChange={(e) => setForm({ ...form, price: num(e.target.value) })} data-testid="service-price-input" />
            </Field>
          </div>
          {mats + form.labor_amount > 0 && form.price === 0 && (
            <button type="button" className="text-sm font-medium text-brand underline" onClick={() => setForm({ ...form, price: Math.round((mats + form.labor_amount) * 100) / 100 })} data-testid="service-suggest-price">
              Usar materiales + mano de obra como precio ({eur(mats + form.labor_amount)})
            </button>
          )}
          <Field label="Notas" htmlFor="s-notes">
            <Textarea id="s-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} data-testid="service-notes-input" />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="service-cancel-button">Cancelar</Button>
            <Button type="submit" disabled={save.isPending} data-testid="service-save-button">{save.isPending ? "Guardando…" : "Guardar servicio"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
