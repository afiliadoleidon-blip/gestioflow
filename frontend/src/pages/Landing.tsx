import { Link } from "react-router-dom";
import {
  ArrowRight, BellRing, Bot, CalendarClock, CheckCircle2, ClipboardList, Droplets, FileText, MessageCircle,
  MonitorSmartphone, Snowflake, Users, Wallet, Wrench, Zap, Hammer, Mic,
} from "lucide-react";
import { FAQ, PublicFooter, PublicHeader } from "@/components/PublicChrome";
import { VoiceSection } from "@/components/landing/VoiceSection";
import { VoiceIntroModal } from "@/components/landing/VoiceIntroModal";
import { buttonVariants } from "@/components/ui/button";
import { usePageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

const BENEFITS = [
  { icon: Users, title: "Todos tus clientes en un lugar", text: "Teléfono, email, dirección, notas e historial de presupuestos y trabajos de cada cliente." },
  { icon: FileText, title: "Presupuestos profesionales", text: "Materiales, mano de obra, descuentos e IVA configurable con cálculo automático del total." },
  { icon: ClipboardList, title: "PDF con tu imagen", text: "Documentos en PDF con tus datos fiscales, listos para enviar o imprimir." },
  { icon: MessageCircle, title: "Envío por WhatsApp y email", text: "Comparte el presupuesto con un toque y deja que el cliente lo abra desde su móvil." },
  { icon: CalendarClock, title: "Agenda de trabajos", text: "Programa visitas y servicios con fecha y hora, y ve de un vistazo lo que tienes por delante." },
  { icon: Wrench, title: "Servicios realizados y pendientes", text: "Controla qué está programado, en curso o terminado, y qué falta por cobrar." },
  { icon: Wallet, title: "Ingresos y gastos", text: "Cobros recibidos, gastos del mes y beneficio estimado con tus datos reales." },
  { icon: Bot, title: "Inteligencia artificial", text: "Describe el trabajo o díctalo por voz y obtén un borrador de presupuesto o un mensaje para tu cliente." },
  { icon: MonitorSmartphone, title: "Desde el móvil o el ordenador", text: "Funciona en cualquier navegador. Sin instalaciones ni configuraciones complicadas." },
];

const STEPS = [
  { title: "Da de alta a tu cliente", text: "Nombre y teléfono bastan para empezar. El resto lo completas cuando quieras." },
  { title: "Crea el presupuesto", text: "Añade materiales y horas, o pide un borrador al asistente IA. El total se calcula solo." },
  { title: "Envíalo en segundos", text: "Por WhatsApp o email, con enlace al PDF. Si no responde, GestioFlow te avisa." },
  { title: "Agenda y cobra", text: "Convierte el presupuesto aceptado en un servicio en tu agenda y marca el cobro al terminar." },
];

const TRADES = [
  { icon: Zap, name: "Electricistas", text: "Gestiona instalaciones, reparaciones, presupuestos y clientes sin perder tiempo.", tags: ["Cambio de cuadro", "Boletines", "Averías"] },
  { icon: Droplets, name: "Fontaneros", text: "Organiza avisos, reparaciones, presupuestos y visitas a tus clientes.", tags: ["Fugas", "Termos", "Baños"] },
  { icon: Snowflake, name: "Técnicos de climatización", text: "Controla instalaciones, mantenimientos, clientes y presupuestos.", tags: ["Aire acondicionado", "Mantenimientos", "Aerotermia"] },
  { icon: Hammer, name: "Instaladores", text: "Organiza tus trabajos, visitas y presupuestos desde un solo lugar.", tags: ["Montajes", "Reformas", "Mantenimiento"] },
];

export default function Landing() {
  usePageMeta(
    "GestioFlow · Programa de gestión para autónomos y profesionales de servicios",
    "Aplicación para profesionales de servicios: gestión de clientes, presupuestos en PDF, agenda y cobros en un solo lugar. Para electricistas, fontaneros e instaladores. Prueba gratis 14 días.",
    "/",
  );
  return (
    <div className="min-h-dvh bg-page">
      <PublicHeader />

      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-dark text-white">
        <div className="absolute -right-24 top-0 size-[30rem] rounded-full bg-brand/25 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-12 lg:grid-cols-[1.15fr_1fr] lg:pb-24 lg:pt-20">
          <div>
            <a
              href="#voz"
              className="group mb-4 inline-flex items-center gap-2 rounded-full border border-brand-light/30 bg-brand/25 py-1 pl-1 pr-3 text-xs font-semibold text-white transition-colors hover:bg-brand/40"
              data-testid="hero-voice-badge"
            >
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2 py-0.5 text-[#0E5442]"><Mic className="size-3" />Nuevo</span>
              Presupuestos por voz con IA
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </a>
            <br />
            <p className="inline-flex rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-brand-light" data-testid="hero-audience">
              Para electricistas, fontaneros, instaladores y profesionales autónomos.
            </p>
            <h1 className="mt-5 text-[40px] font-extrabold leading-[1.05] sm:text-5xl lg:text-[58px]" data-testid="hero-title">
              Tu negocio de servicios, <span className="text-brand-light">bajo control.</span>
            </h1>
            <p className="mt-5 text-lg font-medium text-white sm:text-xl" data-testid="hero-subtitle">Clientes, presupuestos, agenda y facturación. Todo en un solo lugar.</p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-brand-light/80">
              Organiza tu trabajo, ahorra tiempo y ofrece una imagen más profesional a tus clientes. GestioFlow te ayuda a gestionar tu negocio desde cualquier lugar.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/registro" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6 text-base")} data-testid="landing-hero-register">
                Empieza gratis 14 días <ArrowRight className="size-4" />
              </Link>
              <a href="#como-funciona" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-white/20 bg-transparent px-6 text-base text-white hover:bg-white/10")} data-testid="landing-hero-how">
                Descubre cómo funciona
              </a>
            </div>
            <p className="mt-4 text-sm text-brand-light/70">Sin tarjeta · Sin permanencia · Después, 19,90 €/mes</p>
          </div>

          <div className="relative mx-auto w-full max-w-sm lg:mt-6" aria-hidden>
            <div className="rounded-2xl bg-white p-5 text-ink shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Presupuesto P-0042</p>
                  <p className="font-heading text-lg font-bold leading-tight">Sustitución de termo eléctrico 80 L</p>
                </div>
                <span className="rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-semibold text-[#075985]">Enviado</span>
              </div>
              <div className="mt-4 space-y-2 text-sm">
                {[["Termo eléctrico 80 L", "189,00 €"], ["Kit de válvulas y latiguillos", "24,50 €"], ["Mano de obra · 2 h", "70,00 €"], ["Desplazamiento", "15,00 €"]].map(([a, b]) => (
                  <div key={a} className="flex justify-between border-b border-line pb-2"><span>{a}</span><span className="tabular text-ink-muted">{b}</span></div>
                ))}
              </div>
              <div className="mt-4 flex items-end justify-between rounded-xl bg-brand-light p-3">
                <span className="text-sm font-medium text-[#0E5442]">Total con IVA (21%)</span>
                <span className="tabular font-heading text-2xl font-bold text-[#0E5442]">361,19 €</span>
              </div>
            </div>
            <div className="absolute -bottom-8 -left-3 w-60 rounded-xl border border-line bg-white p-3 text-sm text-ink shadow-xl sm:-left-10">
              <p className="flex items-center gap-2 font-semibold"><CalendarClock className="size-4 text-brand" /> Mañana · 09:30</p>
              <p className="text-xs text-ink-muted">Mantenimiento aire acondicionado</p>
            </div>
            <div className="absolute -right-2 -top-5 rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-ink shadow-lg sm:-right-8">
              <span className="flex items-center gap-1.5"><BellRing className="size-3.5 text-amber-500" />3 días sin respuesta</span>
            </div>
          </div>
        </div>
      </section>

      {/* Differentiator: voice → AI budget */}
      <VoiceSection />

      {/* Benefits */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20" id="beneficios">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Todo lo que necesitas</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-bold text-ink sm:text-4xl">Menos papeleo, más tiempo para tus trabajos</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="benefits-grid">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-line bg-white p-6">
              <span className="grid size-10 place-items-center rounded-xl bg-brand-light text-brand"><Icon className="size-5" /></span>
              <h3 className="mt-4 font-heading text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="scroll-mt-20 border-y border-line bg-white" id="como-funciona" data-testid="how-section">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Cómo funciona</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold text-ink sm:text-4xl">Del primer contacto al cobro, en cuatro pasos</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="grid size-10 place-items-center rounded-full bg-brand-dark font-heading text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 font-heading text-base font-semibold text-ink">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Trades */}
      <section className="scroll-mt-20 mx-auto max-w-6xl px-5 py-16 sm:py-20" id="profesiones" data-testid="trades-section">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Una herramienta, muchos oficios</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-bold text-ink sm:text-4xl">Pensado para profesionales que trabajan solos o con un equipo pequeño</h2>
        <p className="mt-3 max-w-2xl text-ink-muted">Sin funciones de gran empresa ni configuraciones complejas. Solo lo que necesitas para organizar tu día a día.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {TRADES.map(({ icon: Icon, name, text, tags }) => (
            <div key={name} className="flex gap-4 rounded-2xl border border-line bg-white p-6" data-testid={`trade-${name.split(" ")[0].toLowerCase()}`}>
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-dark text-brand-light"><Icon className="size-6" /></span>
              <div>
                <h3 className="font-heading text-lg font-semibold text-ink">{name}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{text}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="rounded-full bg-page px-2.5 py-0.5 text-xs font-medium text-ink">{t}</span>)}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-ink-muted">¿Te dedicas al mantenimiento, las reparaciones u otro servicio técnico? GestioFlow también es para ti.</p>
      </section>

      {/* Pricing teaser */}
      <section className="mx-auto max-w-6xl px-5 pb-16 sm:pb-20">
        <div className="grid items-center gap-8 rounded-3xl bg-brand-dark p-8 text-white lg:grid-cols-[1fr_auto] lg:p-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-light">Un solo plan, sin sorpresas</p>
            <p className="mt-3 font-heading text-5xl font-extrabold">19,90 €<span className="text-lg font-medium text-brand-light"> /mes</span></p>
            <p className="mt-2 text-sm text-brand-light/80">14 días gratis sin tarjeta. Sin permanencia: cancelas cuando quieras.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/registro" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6")} data-testid="landing-pricing-register">Empieza gratis 14 días</Link>
            <Link to="/precios" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-white/20 bg-transparent px-6 text-white hover:bg-white/10")} data-testid="landing-pricing-link">Ver qué incluye</Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="scroll-mt-20 border-t border-line bg-white" id="preguntas">
        <div className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
          <h2 className="text-3xl font-bold text-ink">Preguntas frecuentes</h2>
          <div className="mt-8 divide-y divide-line" data-testid="faq-list">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink">
                  {f.q}<span className="text-xl text-brand transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 flex flex-col items-start gap-3 rounded-2xl bg-brand-light p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 font-heading font-semibold text-[#0E5442]"><CheckCircle2 className="size-5" />Empieza hoy y envía tu primer presupuesto en minutos.</p>
            <Link to="/registro" className={buttonVariants()} data-testid="landing-final-register">Crear mi cuenta gratis</Link>
          </div>
        </div>
      </section>

      <PublicFooter />
      <VoiceIntroModal />
    </div>
  );
}
