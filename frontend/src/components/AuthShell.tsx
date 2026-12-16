import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/shared";

const POINTS = [
  "Presupuestos profesionales en PDF en 2 minutos",
  "Envío por WhatsApp y email con un toque",
  "Seguimiento automático de presupuestos sin respuesta",
  "Finanzas claras: cobros, gastos y beneficio",
];

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-brand-dark p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-brand/30 blur-3xl" />
        <div className="absolute -bottom-32 left-10 size-80 rounded-full bg-brand-light/10 blur-3xl" />
        <Link to="/" className="relative"><Logo light /></Link>
        <div className="relative max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-light">Para autónomos y pequeñas empresas de servicios</p>
          <h2 className="mt-3 text-4xl font-bold leading-tight">Tu negocio de servicios, bajo control.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-brand-light"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand" />{p}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-brand-light/60">Datos alojados de forma segura y tratados conforme al RGPD.</p>
      </div>
      <div className="flex flex-col justify-center bg-page px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md animate-fade-up">
          <Link to="/" className="mb-8 inline-block lg:hidden"><Logo /></Link>
          <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_10px_30px_-12px_rgba(16,45,42,0.15)] sm:p-8">
            <h1 className="text-2xl font-bold text-ink" data-testid="auth-title">{title}</h1>
            <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-sm text-ink-muted">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
