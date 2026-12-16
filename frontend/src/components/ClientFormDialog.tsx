import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/shared";
import { apiPost, apiPut } from "@/lib/api";
import { errMsg } from "@/lib/format";
import type { Client, ClientIn } from "@/lib/types";

const EMPTY: ClientIn = { name: "", nif: "", phone: "", email: "", address: "", notes: "" };

export function ClientFormDialog({ open, onOpenChange, client, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; client?: Client | null; onSaved?: (c: Client) => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<ClientIn>(client ? { ...client, email: client.email ?? "" } : EMPTY);
  const [key, setKey] = useState(client?.id ?? "new");
  if ((client?.id ?? "new") !== key) {
    setKey(client?.id ?? "new");
    setForm(client ? { ...client, email: client.email ?? "" } : EMPTY);
  }

  const save = useMutation({
    mutationFn: (body: ClientIn) => (client ? apiPut<Client>(`/clients/${client.id}`, body) : apiPost<Client>("/clients", body)),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ["clients"] });
      qc.invalidateQueries({ queryKey: ["client", c.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(client ? "Cliente actualizado" : "Cliente registrado");
      if (!client) setForm(EMPTY);
      onOpenChange(false);
      onSaved?.(c);
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast.error("Indica el nombre del cliente");
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return toast.error("El email no es válido");
    save.mutate({ ...form, email: form.email?.trim() || null });
  };
  const bind = (k: keyof ClientIn) => ({
    value: (form[k] as string) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value }),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{client ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" data-testid="client-form">
          <Field label="Nombre o razón social *" htmlFor="c-name">
            <Input id="c-name" autoFocus {...bind("name")} data-testid="client-name-input" />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Teléfono" htmlFor="c-phone">
              <Input id="c-phone" type="tel" inputMode="tel" placeholder="600 123 456" {...bind("phone")} data-testid="client-phone-input" />
            </Field>
            <Field label="Email" htmlFor="c-email">
              <Input id="c-email" type="email" {...bind("email")} data-testid="client-email-input" />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Field label="Dirección" htmlFor="c-address">
                <Input id="c-address" {...bind("address")} data-testid="client-address-input" />
              </Field>
            </div>
            <Field label="NIF/CIF" htmlFor="c-nif">
              <Input id="c-nif" {...bind("nif")} data-testid="client-nif-input" />
            </Field>
          </div>
          <Field label="Notas técnicas" htmlFor="c-notes">
            <Textarea id="c-notes" rows={2} placeholder="Acceso, horario, tipo de instalación…" {...bind("notes")} data-testid="client-notes-input" />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="client-cancel-button">Cancelar</Button>
            <Button type="submit" disabled={save.isPending} data-testid="client-save-button">
              {save.isPending ? "Guardando…" : "Guardar cliente"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
