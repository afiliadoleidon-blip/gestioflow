import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import type { PaymentStatusOut } from "@/lib/types";

export function PaymentSuccess() {
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const sid = params.get("session_id") ?? "";
  const q = useQuery({
    queryKey: ["payment-status", sid],
    queryFn: async () => {
      const r = await apiGet<PaymentStatusOut>(`/billing/status/${sid}`);
      if (r.payment_status === "paid") { qc.invalidateQueries({ queryKey: ["me"] }); qc.invalidateQueries({ queryKey: ["plan"] }); }
      return r;
    },
    enabled: !!sid,
    refetchInterval: (query) => {
      const d = query.state.data;
      return d && (d.payment_status === "paid" || d.status === "expired") ? false : query.state.dataUpdateCount < 15 ? 2000 : false;
    },
  });
  const paid = q.data?.payment_status === "paid";
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 text-center" data-testid="payment-result">
      {paid ? <CheckCircle2 className="mx-auto size-12 text-brand" /> : <Loader2 className="mx-auto size-12 animate-spin text-brand" />}
      <h1 className="mt-4 text-2xl font-bold text-ink" data-testid="payment-result-title">{paid ? "¡Premium activado!" : "Confirmando tu pago…"}</h1>
      <p className="mt-2 text-sm text-ink-muted">{paid ? "Gracias por confiar en GestioFlow." : q.isError ? "No hemos podido confirmar el pago todavía. Revisa tu plan en Ajustes." : "Esto tarda unos segundos."}</p>
      <Link to="/panel" className={`${buttonVariants()} mt-6`} data-testid="payment-go-dashboard">Ir al panel</Link>
    </div>
  );
}

export function PaymentCancel() {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-line bg-white p-8 text-center" data-testid="payment-cancel">
      <XCircle className="mx-auto size-12 text-ink-muted" />
      <h1 className="mt-4 text-2xl font-bold text-ink">Pago cancelado</h1>
      <p className="mt-2 text-sm text-ink-muted">No se ha realizado ningún cargo. Puedes activar Premium cuando quieras.</p>
      <Link to="/ajustes?tab=plan" className={`${buttonVariants()} mt-6`} data-testid="payment-back-plan">Volver a Suscripción</Link>
    </div>
  );
}
