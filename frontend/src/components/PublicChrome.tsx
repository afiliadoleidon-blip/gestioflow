import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/shared";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/#voz", label: "Presupuesto por voz", id: "nav-voice" },
  { href: "/#como-funciona", label: "Cómo funciona", id: "nav-how" },
  { href: "/#profesiones", label: "Profesiones", id: "nav-trades" },
  { href: "/precios", label: "Precios", id: "nav-pricing" },
];

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-brand-dark/95 backdrop-blur" data-testid="public-header">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/" aria-label="GestioFlow, inicio"><Logo light /></Link>
        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-sm font-medium text-brand-light/85 transition-colors hover:text-white" data-testid={l.id}>{l.label}</a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link to="/login" className="hidden px-3 text-sm font-medium text-brand-light hover:text-white sm:inline" data-testid="landing-login-link">Entrar</Link>
          <Link to="/registro" className={cn(buttonVariants({ size: "sm" }), "h-9")} data-testid="landing-header-register">Prueba gratis</Link>
          <button className="grid size-9 place-items-center rounded-lg text-white md:hidden" aria-label="Abrir menú" onClick={() => setOpen((o) => !o)} data-testid="public-menu-toggle">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-white/10 px-5 pb-4 md:hidden" data-testid="public-mobile-menu">
          {[...LINKS, { href: "/login", label: "Entrar", id: "nav-login" }].map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-3 text-base font-medium text-brand-light" data-testid={`mobile-${l.id}`}>{l.label}</a>
          ))}
        </nav>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-line bg-white" data-testid="public-footer">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm text-ink-muted">Programa de gestión para autónomos y pequeñas empresas de servicios en España.</p>
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm">
          <a href="/#como-funciona" className="text-ink-muted hover:text-ink">Cómo funciona</a>
          <Link to="/precios" className="text-ink-muted hover:text-ink" data-testid="footer-pricing-link">Precios</Link>
          <a href="/#profesiones" className="text-ink-muted hover:text-ink">Profesiones</a>
          <Link to="/registro" className="text-ink-muted hover:text-ink">Crear cuenta</Link>
          <a href="/#preguntas" className="text-ink-muted hover:text-ink">Preguntas frecuentes</a>
          <Link to="/login" className="text-ink-muted hover:text-ink">Entrar</Link>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-ink-muted">
        © {new Date().getFullYear()} GestioFlow · gestioflow.app · Datos tratados conforme al RGPD
      </div>
    </footer>
  );
}

export const PLAN_FEATURES = [
  "Clientes ilimitados con su historial",
  "Presupuestos ilimitados con PDF profesional",
  "Envío por WhatsApp y por email",
  "Agenda de servicios y control de cobros",
  "Ingresos, gastos y beneficio estimado",
  "Avisos de presupuestos sin respuesta",
  "Asistente con inteligencia artificial y dictado por voz",
  "Exportación y eliminación de tus datos (RGPD)",
];

export const FAQ = [
  { q: "¿Necesito tarjeta para la prueba gratuita?", a: "No. Creas tu cuenta con tu email y tienes 14 días para probar GestioFlow sin introducir ningún método de pago." },
  { q: "¿Qué pasa cuando terminan los 14 días?", a: "No se te cobra nada automáticamente. Si quieres seguir usando todas las funciones, incluido el asistente IA, activas el plan Premium desde Ajustes. Tus datos se conservan y puedes exportarlos cuando quieras." },
  { q: "¿Cómo se cobra la suscripción?", a: "19,90 € al mes con tarjeta, mediante la pasarela de pago segura Stripe. La suscripción se renueva automáticamente cada mes. El importe final se muestra antes de confirmar el pago." },
  { q: "¿Puedo cancelar cuando quiera?", a: "Sí, sin permanencia. Cancelas desde Ajustes › Suscripción y no se realizan más cargos." },
  { q: "¿Funciona en el móvil?", a: "Sí. GestioFlow está pensado para usarse desde el móvil, en la obra o en casa del cliente, y también funciona en tablet y ordenador. No hace falta instalar nada." },
  { q: "¿Mis datos y los de mis clientes están seguros?", a: "Cada cuenta solo puede ver su propia información. Puedes descargar todos tus datos o eliminar tu cuenta en cualquier momento, conforme al RGPD." },
];
