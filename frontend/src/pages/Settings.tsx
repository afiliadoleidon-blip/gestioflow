import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, CreditCard, Download, ShieldCheck, Trash2 } from "lucide-react";
import { Field, NativeSelect, PageHeader, Panel } from "@/components/shared";
import { PLAN_FEATURES } from "@/components/PublicChrome";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { errMsg, eur, fmtDate } from "@/lib/format";
import { useMe } from "@/lib/hooks";
import { endSession } from "@/lib/session";
import type { CheckoutOut, MessageOut, PlanOut, ProfileUpdate, User } from "@/lib/types";

const TRADES = ["Electricidad", "Fontanería", "Climatización", "Instalaciones", "Mantenimiento y reparaciones", "Otros servicios"];


function useProfileForm({ me }: { me: User }) {
  const qc = useQueryClient();
  const [p, setP] = useState<ProfileUpdate>({ ...me });
  const save = useMutation({
    mutationFn: (body: ProfileUpdate) => apiPut<User>("/auth/profile", body),
    onSuccess: (u) => { qc.setQueryData(["me"], u); qc.invalidateQueries({ queryKey: ["followups"] }); toast.success("Ajustes guardados"); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const bind = (k: keyof ProfileUpdate) => ({ value: String(p[k] ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value }) });
  const numBind = (k: keyof ProfileUpdate) => ({ inputMode: "decimal" as const, value: String(p[k]), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: Number(e.target.value.replace(",", ".")) || 0 }) });
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (p.name.trim().length < 2) return toast.error("Indica tu nombre"); save.mutate(p); };

  return { p, setP, bind, numBind, submit, saving: save.isPending };
}

export default function SettingsPage() {
  const { data: me } = useMe();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "negocio";
  if (!me) return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
  return (
    <div>
      <PageHeader title="Ajustes" subtitle="Datos de tu negocio, preferencias, suscripción y privacidad." />
      <Tabs value={tab} onValueChange={(v) => setParams({ tab: String(v) }, { replace: true })}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="negocio" data-testid="settings-tab-business">Negocio</TabsTrigger>
          <TabsTrigger value="preferencias" data-testid="settings-tab-preferences">Preferencias</TabsTrigger>
          <TabsTrigger value="plan" data-testid="settings-tab-plan">Suscripción</TabsTrigger>
          <TabsTrigger value="cuenta" data-testid="settings-tab-account">Cuenta</TabsTrigger>
        </TabsList>
        <SettingsBody me={me} />
      </Tabs>
    </div>
  );
}

function SettingsBody({ me }: { me: User }) {
  const f = useProfileForm({ me });
  return (
    <>
      <TabsContent value="negocio" className="mt-4">
        <Panel title="Datos que aparecen en tus presupuestos">
          <form className="space-y-4" onSubmit={f.submit} data-testid="business-form">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tu nombre *" htmlFor="p-name"><Input id="p-name" {...f.bind("name")} data-testid="profile-name-input" /></Field>
              <Field label="Nombre comercial" htmlFor="p-biz"><Input id="p-biz" {...f.bind("business_name")} data-testid="profile-business-input" /></Field>
              <Field label="Actividad" htmlFor="p-trade" hint="Ayuda al asistente IA a sugerir materiales de tu oficio.">
                <NativeSelect id="p-trade" value={f.p.trade} onChange={(e) => f.setP({ ...f.p, trade: e.target.value })} data-testid="profile-trade-select">
                  <option value="">Selecciona tu actividad…</option>
                  {TRADES.map((t) => <option key={t} value={t}>{t}</option>)}
                </NativeSelect>
              </Field>
              <Field label="NIF/CIF" htmlFor="p-nif"><Input id="p-nif" {...f.bind("nif")} data-testid="profile-nif-input" /></Field>
              <Field label="Teléfono" htmlFor="p-phone"><Input id="p-phone" type="tel" {...f.bind("phone")} data-testid="profile-phone-input" /></Field>
              <Field label="Dirección" htmlFor="p-addr"><Input id="p-addr" {...f.bind("address")} data-testid="profile-address-input" /></Field>
              <div className="grid grid-cols-[1fr_2fr] gap-3">
                <Field label="C.P." htmlFor="p-cp"><Input id="p-cp" {...f.bind("postal_code")} data-testid="profile-postal-input" /></Field>
                <Field label="Localidad" htmlFor="p-city"><Input id="p-city" {...f.bind("city")} data-testid="profile-city-input" /></Field>
              </div>
              <Field label="IBAN para cobros" htmlFor="p-iban" hint="Se muestra en las condiciones del PDF."><Input id="p-iban" {...f.bind("iban")} data-testid="profile-iban-input" /></Field>
              <Field label="Email de la cuenta"><Input value={me.email} disabled /></Field>
            </div>
            <Button type="submit" disabled={f.saving} data-testid="business-save-button">{f.saving ? "Guardando…" : "Guardar datos"}</Button>
          </form>
        </Panel>
      </TabsContent>

      <TabsContent value="preferencias" className="mt-4">
        <Panel title="Valores por defecto y recordatorios">
          <form className="space-y-4" onSubmit={f.submit} data-testid="preferences-form">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="IVA por defecto" htmlFor="p-vat">
                <NativeSelect id="p-vat" value={String(f.p.default_vat)} onChange={(e) => f.setP({ ...f.p, default_vat: Number(e.target.value) })} data-testid="pref-vat-select">
                  <option value="21">21% (general)</option><option value="10">10% (reformas vivienda)</option><option value="4">4%</option><option value="0">0% (exento / ISP)</option>
                </NativeSelect>
              </Field>
              <Field label="Tarifa mano de obra (€/h)" htmlFor="p-rate"><Input id="p-rate" {...f.numBind("labor_rate")} data-testid="pref-labor-rate-input" /></Field>
              <Field label="Validez presupuestos (días)" htmlFor="p-valid"><Input id="p-valid" {...f.numBind("budget_validity_days")} data-testid="pref-validity-input" /></Field>
            </div>
            <div className="rounded-xl border border-line bg-page/60 p-4">
              <label className="flex items-center gap-2.5 text-sm font-medium text-ink">
                <Checkbox checked={f.p.followup_enabled} onCheckedChange={(v) => f.setP({ ...f.p, followup_enabled: !!v })} data-testid="pref-followup-enabled" />
                Avisarme de presupuestos enviados sin respuesta
              </label>
              <div className="mt-3 max-w-xs">
                <Field label="Avisar tras (días)" htmlFor="p-fu" hint="Ej.: 3 días después del envío. Tras cada seguimiento, se vuelve a avisar pasado el mismo plazo.">
                  <NativeSelect id="p-fu" value={String(f.p.followup_days)} onChange={(e) => f.setP({ ...f.p, followup_days: Number(e.target.value) })} disabled={!f.p.followup_enabled} data-testid="pref-followup-days-select">
                    {[1, 2, 3, 5, 7, 10, 14].map((d) => <option key={d} value={d}>{d} {d === 1 ? "día" : "días"}</option>)}
                  </NativeSelect>
                </Field>
              </div>
            </div>
            <Button type="submit" disabled={f.saving} data-testid="preferences-save-button">{f.saving ? "Guardando…" : "Guardar preferencias"}</Button>
          </form>
        </Panel>
      </TabsContent>

      <TabsContent value="plan" className="mt-4"><PlanTab /></TabsContent>
      <TabsContent value="cuenta" className="mt-4"><AccountTab /></TabsContent>
    </>
  );
}

function PlanTab() {
  const qc = useQueryClient();
  const plan = useQuery({ queryKey: ["plan"], queryFn: () => apiGet<PlanOut>("/billing/plan") });
  const checkout = useMutation({
    mutationFn: () => apiPost<CheckoutOut>("/billing/checkout", { origin_url: window.location.origin }),
    onSuccess: (r) => { window.location.href = r.checkout_url; },
    onError: (e) => toast.error(errMsg(e)),
  });
  const cancel = useMutation({
    mutationFn: () => apiPost<{ ok: boolean; cancel_at?: string | null }>("/billing/cancel"),
    onSuccess: (r) => {
      ["plan", "me"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success(r.cancel_at ? `Suscripción cancelada. Premium sigue activo hasta el ${fmtDate(r.cancel_at)}.` : "Suscripción cancelada");
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  const p = plan.data;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rounded-2xl bg-brand-dark p-6 text-white" data-testid="plan-card">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-light">GestioFlow Premium</p>
        <p className="mt-2 font-heading text-4xl font-extrabold">{eur(p?.price ?? 19.9)}<span className="text-base font-medium text-brand-light"> /mes</span></p>
        <p className="text-xs text-brand-light/80">Facturación mensual · cancela cuando quieras</p>
        <ul className="mt-5 space-y-2 text-sm">{PLAN_FEATURES.map((x) => <li key={x} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-brand-light" />{x}</li>)}</ul>
      </div>
      <Panel title="Tu plan">
        {p && (
          <div className="space-y-4">
            <p className="text-sm text-ink" data-testid="plan-status-text">
              {p.plan_status === "premium" && !p.cancel_at && <>Plan <b>Premium</b> activo{p.premium_since ? ` desde el ${fmtDate(p.premium_since)}` : ""}.</>}
              {p.plan_status === "premium" && p.cancel_at && <>Suscripción cancelada. Tu plan <b>Premium</b> sigue activo hasta el <b>{fmtDate(p.cancel_at)}</b> y no se renovará.</>}
              {p.plan_status === "trial" && <>Estás en la <b>prueba gratuita</b> hasta el <b>{fmtDate(p.trial_ends_at)}</b>.</>}
              {p.plan_status === "expired" && <>Tu prueba gratuita terminó el {fmtDate(p.trial_ends_at)}.</>}
            </p>
            {p.mode === "test" && (
              <p className="rounded-lg bg-[#E0F2FE] p-3 text-xs text-[#075985]" data-testid="plan-test-mode-note">
                Pagos en <b>modo prueba</b> de Stripe: no se realiza ningún cargo real. Usa la tarjeta 4242 4242 4242 4242, cualquier fecha futura y CVC.
              </p>
            )}
            {p.plan_status !== "premium" ? (
              <Button className="h-11 w-full" onClick={() => checkout.mutate()} disabled={checkout.isPending} data-testid="plan-subscribe-button"><CreditCard className="size-4" />{checkout.isPending ? "Redirigiendo a Stripe…" : "Activar Premium"}</Button>
            ) : p.cancel_at ? null : (
              <Button variant="outline" className="w-full" onClick={() => { if (confirm("¿Cancelar la suscripción Premium? Seguirás teniendo Premium hasta el final del periodo ya pagado.")) cancel.mutate(); }} data-testid="plan-cancel-button">Cancelar suscripción</Button>
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}

function AccountTab() {
  const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [delOpen, setDelOpen] = useState(false);
  const [delPw, setDelPw] = useState("");
  const change = useMutation({
    mutationFn: () => apiPost<MessageOut>("/auth/change-password", pw),
    onSuccess: (r) => { toast.success(r.message); setPw({ current_password: "", new_password: "" }); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: () => fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: delPw }) })
      .then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => null))?.detail ?? "No se pudo eliminar la cuenta"); }),
    onSuccess: () => { toast.success("Cuenta eliminada"); endSession("/"); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Error"),
  });
  const exportData = async () => {
    try {
      const data = await apiGet<unknown>("/account/export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: "gestioflow-mis-datos.json" });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Cambiar contraseña">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (pw.new_password.length < 8) return toast.error("Mínimo 8 caracteres"); change.mutate(); }} data-testid="change-password-form">
          <Field label="Contraseña actual" htmlFor="pw-c"><Input id="pw-c" type="password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} data-testid="current-password-input" /></Field>
          <Field label="Nueva contraseña" htmlFor="pw-n"><Input id="pw-n" type="password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} data-testid="new-password-input" /></Field>
          <Button type="submit" disabled={change.isPending} data-testid="change-password-button">Actualizar contraseña</Button>
        </form>
      </Panel>
      <Panel title="Privacidad (RGPD)">
        <p className="flex items-start gap-2 text-sm text-ink-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" />Tus datos y los de tus clientes solo son accesibles desde tu cuenta. Puedes descargarlos o eliminarlos cuando quieras.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportData} data-testid="export-data-button"><Download className="size-4" />Descargar mis datos</Button>
          <Button variant="destructive" onClick={() => setDelOpen(true)} data-testid="delete-account-button"><Trash2 className="size-4" />Eliminar cuenta</Button>
          <Button variant="ghost" onClick={() => endSession()} data-testid="settings-logout-button">Cerrar sesión</Button>
        </div>
      </Panel>
      <Dialog open={delOpen} onOpenChange={setDelOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Eliminar cuenta definitivamente</DialogTitle><DialogDescription>Se borrarán todos tus clientes, presupuestos, servicios y gastos. Esta acción no se puede deshacer.</DialogDescription></DialogHeader>
          <Field label="Confirma con tu contraseña" htmlFor="del-pw"><Input id="del-pw" type="password" value={delPw} onChange={(e) => setDelPw(e.target.value)} data-testid="delete-account-password" /></Field>
          <DialogFooter><Button variant="outline" onClick={() => setDelOpen(false)}>Cancelar</Button><Button variant="destructive" onClick={() => del.mutate()} disabled={!delPw || del.isPending} data-testid="delete-account-confirm">Eliminar todo</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
