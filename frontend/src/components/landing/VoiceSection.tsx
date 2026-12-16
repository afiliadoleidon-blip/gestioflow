import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Mic, Send, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { VoiceDemo } from "./VoiceDemo";

const STEPS = [
  { icon: Mic, title: "Dicta el trabajo", text: "Pulsa «Dictar» y explica lo que necesita el cliente, como se lo contarías a un compañero." },
  { icon: Sparkles, title: "La IA monta el presupuesto", text: "Título, descripción técnica, materiales con precios y horas de mano de obra, en segundos." },
  { icon: Send, title: "Revisa y envía", text: "Ajusta lo que quieras y envíalo por WhatsApp o email con tu PDF profesional." },
];

/** Landing highlight of the product's differentiator: budgets created by voice with AI. */
export function VoiceSection() {
  const reduce = useReducedMotion();
  const reveal = (delay = 0) =>
    reduce
      ? {}
      : { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-80px" }, transition: { duration: 0.55, delay } };

  return (
    <section
      id="voz"
      className="relative scroll-mt-20 overflow-hidden bg-gradient-to-b from-brand-dark to-[#0A1E1C] text-white"
      data-testid="voice-section"
    >
      <div className="pointer-events-none absolute -left-32 top-10 size-[28rem] rounded-full bg-brand/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 size-[22rem] rounded-full bg-[#1FA884]/15 blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 sm:py-24 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <motion.p {...reveal()} className="inline-flex items-center gap-2 rounded-full border border-brand-light/25 bg-brand-light/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-brand-light">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-light opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-brand-light" />
            </span>
            Exclusivo de GestioFlow
          </motion.p>
          <motion.h2 {...reveal(0.05)} className="mt-5 text-4xl font-extrabold leading-[1.08] sm:text-5xl">
            Habla. Tu presupuesto <span className="bg-gradient-to-r from-brand-light to-[#7DDBBE] bg-clip-text text-transparent">se escribe solo.</span>
          </motion.h2>
          <motion.p {...reveal(0.1)} className="mt-5 max-w-xl text-lg leading-relaxed text-brand-light/85">
            Desde la obra, en la furgoneta o en casa del cliente: describe el trabajo en voz alta y la inteligencia artificial
            lo convierte en un presupuesto profesional, listo para revisar y enviar. Sin teclear, sin papeles.
          </motion.p>

          <ol className="mt-9 space-y-5">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <motion.li key={title} {...reveal(0.15 + i * 0.1)} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-brand-light">
                  <Icon className="size-5" />
                </span>
                <div>
                  <h3 className="font-heading text-base font-semibold text-white">
                    <span className="mr-2 text-brand-light/60">{i + 1}.</span>{title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-brand-light/75">{text}</p>
                </div>
              </motion.li>
            ))}
          </ol>

          <motion.div {...reveal(0.45)} className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link to="/registro" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6 text-base shadow-lg shadow-brand/30")} data-testid="voice-section-register">
              Pruébalo gratis 14 días <ArrowRight className="size-4" />
            </Link>
            <p className="text-sm text-brand-light/70">Funciona en Chrome, Edge y Safari · Sin instalar nada</p>
          </motion.div>
        </div>

        <motion.div {...reveal(0.2)} aria-hidden>
          <VoiceDemo />
        </motion.div>
      </div>
    </section>
  );
}
