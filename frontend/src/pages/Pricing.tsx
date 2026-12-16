import { Link } from "react-router-dom";
import { CheckCircle2, CreditCard, RefreshCcw, ShieldCheck, XCircle } from "lucide-react";
import { FAQ, PLAN_FEATURES, PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { buttonVariants } from "@/components/ui/button";
import { usePageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

const TERMS = [
  { icon: CheckCircle2, title: "14 días gratis, sin tarjeta", text: "Pruebas todas las funciones sin introducir ningún método de pago. Al terminar, no se te cobra nada automáticamente." },
  { icon: CreditCard, title: "Pago mensual seguro", text: "Si decides continuar, activas Premium desde Ajustes y pagas 19,90 € al mes con tarjeta a través de Stripe. El importe final se muestra antes de confirmar." },
  { icon: RefreshCcw, title: "Renovación mensual", text: "La suscripción se renueva automáticamente cada mes, en la misma fecha en que la activaste." },
  { icon: XCircle, title: "Cancela cuando quieras", text: "Sin permanencia. Cancelas desde Ajustes › Suscripción y no se realizan más cargos." },
];

export default function Pricing() {
  usePageMeta(
    "Precios · GestioFlow, programa de gestión para autónomos",
    "Programa de gestión para autónomos y profesionales de servicios por 19,90 € al mes. 14 días gratis sin tarjeta, sin permanencia. Presupuestos, clientes, agenda y cobros.",
    "/precios",
  );
  return (
    <div className="min-h-dvh bg-page">
      <PublicHeader />
      <section className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Precios</p>
          <h1 className="mt-2 text-4xl font-extrabold text-ink sm:text-5xl" data-testid="page-title">Un plan claro para tu negocio</h1>
          <p className="mt-3 text-lg text-ink-muted">Todo incluido, sin módulos extra ni letra pequeña.</p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="rounded-3xl bg-brand-dark p-8 text-white shadow-xl" data-testid="pricing-plan-card">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-light">GestioFlow Premium</p>
            <p className="mt-3 font-heading text-6xl font-extrabold" data-testid="pricing-price">19,90 €<span className="text-lg font-medium text-brand-light"> /mes</span></p>
            <p className="mt-2 text-sm text-brand-light/80">Facturación mensual · Sin permanencia</p>
            <Link to="/registro" className={cn(buttonVariants({ size: "lg" }), "mt-7 h-12 w-full text-base")} data-testid="pricing-register-button">Empieza gratis 14 días</Link>
            <p className="mt-3 text-center text-xs text-brand-light/70">No necesitas tarjeta para la prueba</p>
          </div>
          <div className="rounded-3xl border border-line bg-white p-8">
            <h2 className="font-heading text-lg font-semibold text-ink">Qué incluye</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2" data-testid="pricing-features">
              {PLAN_FEATURES.map((f) => <li key={f} className="flex items-start gap-2 text-sm text-ink"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" />{f}</li>)}
            </ul>
            <p className="mt-6 flex items-start gap-2 rounded-xl bg-page p-3 text-xs text-ink-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" />Cada cuenta solo accede a su propia información. Puedes exportar o eliminar tus datos en cualquier momento.</p>
          </div>
        </div>

        <h2 className="mt-16 text-2xl font-bold text-ink">Condiciones claras</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="pricing-terms">
          {TERMS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-line bg-white p-5">
              <Icon className="size-5 text-brand" />
              <h3 className="mt-3 font-heading text-base font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{text}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-16 text-2xl font-bold text-ink">Preguntas frecuentes</h2>
        <div className="mt-4 max-w-3xl divide-y divide-line">
          {FAQ.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink">{f.q}<span className="text-xl text-brand transition-transform group-open:rotate-45">+</span></summary>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
      <PublicFooter />
    </div>
  );
}
