import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MicOrb, Waveform } from "./VoiceDemo";

const SEEN_KEY = "gf_voice_intro_v1";
const OPEN_DELAY_MS = 1200;

const POINTS = [
  "Dicta el trabajo y la IA crea el presupuesto completo",
  "Materiales, precios y mano de obra calculados al instante",
  "Envíalo por WhatsApp o email en segundos",
];

function alreadySeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return true; // storage blocked: never nag
  }
}

/** Welcome modal on the landing page, shown once per browser, presenting the voice feature. */
export function VoiceIntroModal() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Skip for automated browsers (e2e checks) and for visitors who already saw it.
    if (navigator.webdriver || alreadySeen()) return;
    const t = setTimeout(() => setOpen(true), OPEN_DELAY_MS);
    return () => clearTimeout(t);
  }, []);

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* ignore */
      }
    }
  };

  const item = (i: number) =>
    reduce ? {} : { initial: { opacity: 0, x: -10 }, animate: { opacity: 1, x: 0 }, transition: { delay: 0.35 + i * 0.12 } };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto overflow-x-hidden p-0 sm:max-w-md [&_[data-slot=dialog-close]]:text-white [&_[data-slot=dialog-close]]:hover:bg-white/10"
        data-testid="voice-intro-modal"
      >
        {/* Animated header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-dark via-[#123B36] to-[#0A1E1C] px-6 pb-5 pt-7 text-center text-white [@media(max-height:640px)]:pb-4 [@media(max-height:640px)]:pt-5">
          <div className="pointer-events-none absolute -top-16 left-1/2 size-64 -translate-x-1/2 rounded-full bg-brand/30 blur-3xl" />
          <motion.div
            initial={reduce ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}
            className="relative mx-auto w-fit"
          >
            <MicOrb size="lg" />
          </motion.div>
          <Waveform bars={26} className="relative mx-auto mt-5 w-fit" />
          <p className="relative mt-3 inline-flex rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-light">
            Novedad · Presupuestos por voz
          </p>
        </div>

        {/* Body */}
        <div className="px-6 pb-5 pt-5">
          <DialogTitle className="text-center font-heading text-2xl font-extrabold leading-tight text-ink">
            Habla y tu presupuesto se hace solo
          </DialogTitle>
          <DialogDescription className="mt-2 text-center text-sm leading-relaxed text-ink-muted">
            El diferencial de GestioFlow: describe el trabajo en voz alta y la inteligencia artificial prepara un presupuesto profesional por ti.
          </DialogDescription>

          <ul className="mt-4 space-y-2">
            {POINTS.map((p, i) => (
              <motion.li key={p} {...item(i)} className="flex items-start gap-2.5 text-sm text-ink">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" />
                {p}
              </motion.li>
            ))}
          </ul>

          <div className="mt-5 flex flex-col gap-1.5">
            <Link
              to="/registro"
              onClick={() => close(false)}
              className={cn(buttonVariants({ size: "lg" }), "h-12 w-full text-base shadow-lg shadow-brand/25")}
              data-testid="voice-intro-register"
            >
              Pruébalo gratis 14 días <ArrowRight className="size-4" />
            </Link>
            <a
              href="#voz"
              onClick={() => close(false)}
              className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-11 w-full text-ink-muted")}
              data-testid="voice-intro-see-how"
            >
              Ver cómo funciona
            </a>
          </div>
          <p className="mt-2 text-center text-xs text-ink-muted">Sin tarjeta · Sin permanencia</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
