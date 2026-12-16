import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bot, Copy, FileText, MessageSquareText, Sparkles } from "lucide-react";
import { VoiceButton } from "@/components/VoiceButton";
import { Field, NativeSelect, PageHeader, Panel } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost } from "@/lib/api";
import { errMsg, eur, materialsTotal } from "@/lib/format";
import { useClients, useMe } from "@/lib/hooks";
import type { AIDraft, AIMessageIn, AIMessageOut, Budget, MessagePurpose } from "@/lib/types";

const PURPOSES: Record<MessagePurpose, string> = {
  seguimiento: "Seguimiento de presupuesto",
  envio: "Envío de presupuesto",
  aceptacion: "Agradecimiento por aceptación",
  recordatorio_pago: "Recordatorio de pago",
  cita: "Confirmación de visita",
  libre: "Mensaje libre",
};

const EXAMPLES = [
  "Cambiar cuadro eléctrico antiguo en piso de 80 m² con 2 diferenciales y 6 magnetotérmicos",
  "Sustituir termo eléctrico de 80 litros y cambiar las válvulas de entrada y salida",
  "Instalar aire acondicionado split de 3.000 frigorías en dormitorio con 4 metros de línea frigorífica",
  "Revisión anual de mantenimiento de caldera de gas y limpieza de quemador",
];

export default function Assistant() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { data: me } = useMe();
  const [desc, setDesc] = useState("");
  const [draft, setDraft] = useState<AIDraft | null>(null);
  const [msgIn, setMsgIn] = useState<AIMessageIn>({ purpose: "seguimiento", budget_id: "", client_id: "", instructions: "" });
  const [msg, setMsg] = useState("");
  const { data: clients = [] } = useClients();
  const budgets = useQuery({ queryKey: ["budgets", "", ""], queryFn: () => apiGet<Budget[]>("/budgets?status=&q=") });

  const gen = useMutation({
    mutationFn: () => apiPost<AIDraft>("/ai/budget-draft", { description: desc }),
    onSuccess: (d) => { setDraft(d); toast.success("Borrador generado"); },
    onError: (e) => toast.error(errMsg(e)),
  });
  const write = useMutation({
    mutationFn: () => apiPost<AIMessageOut>("/ai/message", { ...msgIn, budget_id: msgIn.budget_id || null, client_id: msgIn.client_id || null }),
    onSuccess: (r) => setMsg(r.message),
    onError: (e) => toast.error(errMsg(e)),
  });

  const locked = me?.plan_status === "expired";
  const draftTotal = draft ? materialsTotal(draft.materials) + draft.labor_hours * (me?.labor_rate ?? 0) : 0;

  return (
    <div>
      <PageHeader title="Asistente IA" subtitle="Impulsado por Gemini 3 Flash. Revisa siempre precios y cantidades antes de enviar." />
      {locked && <p className="mb-4 rounded-xl bg-[#FEF3C7] p-3 text-sm text-[#92400E]" data-testid="assistant-locked">Tu prueba ha terminado: activa Premium en Ajustes para usar el asistente.</p>}
      <Tabs defaultValue="budget">
        <TabsList>
          <TabsTrigger value="budget" data-testid="assistant-tab-budget"><FileText className="size-4" />Presupuesto</TabsTrigger>
          <TabsTrigger value="message" data-testid="assistant-tab-message"><MessageSquareText className="size-4" />Mensajes</TabsTrigger>
        </TabsList>

        <TabsContent value="budget" className="mt-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Panel title="Describe el trabajo" className="lg:col-span-5">
              <Textarea rows={6} placeholder="Escribe o dicta lo que necesita el cliente…" value={desc} onChange={(e) => setDesc(e.target.value)} data-testid="assistant-description-input" />
              <div className="mt-3 flex flex-wrap gap-2">
                <VoiceButton testId="assistant-voice-button" onText={(t) => setDesc((d) => `${d}${d ? " " : ""}${t}`)} />
                <Button className="h-10" onClick={() => (desc.trim().length < 8 ? toast.error("Describe el trabajo con algo más de detalle") : gen.mutate())} disabled={gen.isPending || locked} data-testid="assistant-generate-button">
                  <Sparkles className="size-4" />{gen.isPending ? "Generando…" : "Generar borrador"}
                </Button>
              </div>
              {params.get("voz") === "1" && !desc && <p className="mt-3 text-xs text-ink-muted">Pulsa «Dictar» y describe el trabajo en voz alta.</p>}
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">Ejemplos</p>
              <div className="mt-2 space-y-1.5">
                {EXAMPLES.map((ex, i) => (
                  <button key={ex} onClick={() => setDesc(ex)} className="block w-full rounded-lg bg-page px-3 py-2 text-left text-xs text-ink hover:bg-brand-subtle" data-testid={`assistant-example-${i}`}>{ex}</button>
                ))}
              </div>
            </Panel>
            <Panel title="Borrador sugerido" className="lg:col-span-7" testId="assistant-draft-panel">
              {gen.isPending ? (
                <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-8 animate-pulse rounded-lg bg-page" />)}</div>
              ) : !draft ? (
                <div className="flex flex-col items-center py-10 text-center text-sm text-ink-muted"><Bot className="mb-2 size-8 text-brand" />El borrador aparecerá aquí con materiales, cantidades y horas estimadas.</div>
              ) : (
                <div>
                  <p className="font-heading text-lg font-semibold text-ink" data-testid="assistant-draft-title">{draft.title}</p>
                  <p className="mt-1 text-sm text-ink-muted">{draft.description}</p>
                  <ul className="mt-4 divide-y divide-line rounded-xl border border-line" data-testid="assistant-draft-materials">
                    {draft.materials.map((m, i) => (
                      <li key={i} className="flex justify-between gap-3 px-3 py-2 text-sm"><span>{m.quantity} {m.unit} · {m.description}</span><span className="tabular shrink-0 text-ink-muted">{eur(m.unit_price)}</span></li>
                    ))}
                    <li className="flex justify-between px-3 py-2 text-sm font-medium"><span>Mano de obra estimada</span><span>{draft.labor_hours} h</span></li>
                  </ul>
                  {draft.notes && <p className="mt-3 text-xs text-ink-muted">{draft.notes}</p>}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-ink-muted">Base estimada: <b className="tabular text-ink">{eur(draftTotal)}</b> + IVA</span>
                    <Button onClick={() => nav("/presupuestos/nuevo", { state: { draft } })} data-testid="assistant-use-draft-button"><FileText className="size-4" />Crear presupuesto</Button>
                  </div>
                </div>
              )}
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="message" className="mt-4">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Panel title="¿Qué mensaje necesitas?" className="lg:col-span-5">
              <div className="space-y-4">
                <Field label="Tipo de mensaje" htmlFor="m-purpose">
                  <NativeSelect id="m-purpose" value={msgIn.purpose} onChange={(e) => setMsgIn({ ...msgIn, purpose: e.target.value as MessagePurpose })} data-testid="assistant-purpose-select">
                    {(Object.keys(PURPOSES) as MessagePurpose[]).map((p) => <option key={p} value={p}>{PURPOSES[p]}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Presupuesto (opcional)" htmlFor="m-budget">
                  <NativeSelect id="m-budget" value={msgIn.budget_id ?? ""} onChange={(e) => setMsgIn({ ...msgIn, budget_id: e.target.value })} data-testid="assistant-budget-select">
                    <option value="">— Ninguno —</option>
                    {(budgets.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.number} · {b.client_name} · {eur(b.totals.total)}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Cliente (opcional)" htmlFor="m-client">
                  <NativeSelect id="m-client" value={msgIn.client_id ?? ""} onChange={(e) => setMsgIn({ ...msgIn, client_id: e.target.value })} data-testid="assistant-client-select">
                    <option value="">— Ninguno —</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </NativeSelect>
                </Field>
                <Field label="Indicaciones" htmlFor="m-instr">
                  <Textarea id="m-instr" rows={3} placeholder="p. ej. ofrecer empezar el lunes, mencionar garantía de 2 años…" value={msgIn.instructions} onChange={(e) => setMsgIn({ ...msgIn, instructions: e.target.value })} data-testid="assistant-instructions-input" />
                </Field>
                <Button className="h-10 w-full" onClick={() => write.mutate()} disabled={write.isPending || locked} data-testid="assistant-write-button"><Sparkles className="size-4" />{write.isPending ? "Redactando…" : "Redactar mensaje"}</Button>
              </div>
            </Panel>
            <Panel title="Mensaje" className="lg:col-span-7" testId="assistant-message-panel">
              <Textarea rows={9} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Aquí aparecerá el mensaje redactado, listo para editar." data-testid="assistant-message-output" />
              <Button variant="outline" size="sm" className="mt-2" disabled={!msg} onClick={() => { navigator.clipboard.writeText(msg).catch(() => undefined); toast.success("Mensaje copiado"); }} data-testid="assistant-copy-message"><Copy className="size-4" />Copiar</Button>
            </Panel>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
