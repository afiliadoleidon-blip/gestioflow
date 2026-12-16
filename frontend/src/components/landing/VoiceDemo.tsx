import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Mic, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/* Landing-page showcase of the voice → AI budget flow. Purely decorative (aria-hidden by callers):
   it is a scripted animation, not the real feature, so it never touches the API. */

const SPOKEN = "Cambiar termo eléctrico de 80 litros y las válvulas de entrada y salida";
const LINES: [string, string][] = [
  ["Termo eléctrico 80 L", "189,00 €"],
  ["Kit de válvulas y latiguillos", "24,50 €"],
  ["Mano de obra · 2 h", "70,00 €"],
];
const TOTAL = "343,04 €"; // (189 + 24,50 + 70) × 1,21

type Phase = "listen" | "type" | "think" | "build" | "done";
const DURATION: Record<Phase, number> = { listen: 1600, type: 2600, think: 1300, build: 1800, done: 3200 };
const NEXT: Record<Phase, Phase> = { listen: "type", type: "think", think: "build", build: "done", done: "listen" };

/** Microphone with expanding rings: the visual signature of the voice feature. */
export function MicOrb({ active = true, size = "md" }: { active?: boolean; size?: "md" | "lg" }) {
  const reduce = useReducedMotion();
  const dim = size === "lg" ? "size-20" : "size-14";
  return (
    <div className={cn("relative grid place-items-center", dim)}>
      {active && !reduce &&
        [0, 0.6, 1.2].map((delay) => (
          <motion.span
            key={delay}
            className="absolute inset-0 rounded-full bg-brand"
            initial={{ scale: 1, opacity: 0.45 }}
            animate={{ scale: 2.1, opacity: 0 }}
            transition={{ duration: 1.8, repeat: Infinity, delay, ease: "easeOut" }}
          />
        ))}
      <span className={cn("relative grid place-items-center rounded-full bg-gradient-to-br from-[#1FA884] to-brand text-white shadow-lg shadow-brand/40", dim)}>
        <Mic className={size === "lg" ? "size-9" : "size-6"} />
      </span>
    </div>
  );
}

/** Animated voice level bars. */
export function Waveform({ active = true, bars = 18, className }: { active?: boolean; bars?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <div className={cn("flex h-8 items-center gap-[3px]", className)}>
      {Array.from({ length: bars }, (_, i) => {
        const peak = 0.35 + ((i * 37) % 10) / 15;
        return (
          <motion.span
            key={i}
            className="w-[3px] rounded-full bg-brand-light"
            style={{ height: "100%", originY: 0.5 }}
            initial={{ scaleY: 0.2 }}
            animate={active && !reduce ? { scaleY: [0.2, peak, 0.25, peak * 0.8, 0.2] } : { scaleY: 0.2 }}
            transition={{ duration: 1.1, repeat: Infinity, delay: (i % 6) * 0.08, ease: "easeInOut" }}
          />
        );
      })}
    </div>
  );
}

export function VoiceDemo() {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(reduce ? "done" : "listen");
  const [typed, setTyped] = useState(reduce ? SPOKEN.length : 0);

  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(() => setPhase((p) => NEXT[p]), DURATION[phase]);
    if (phase === "listen") setTyped(0);
    return () => clearTimeout(t);
  }, [phase, reduce]);

  useEffect(() => {
    if (phase !== "type") return;
    const step = DURATION.type / SPOKEN.length;
    const id = setInterval(() => setTyped((n) => (n >= SPOKEN.length ? n : n + 1)), step * 0.85);
    return () => clearInterval(id);
  }, [phase]);

  const listening = phase === "listen" || phase === "type";
  const showLines = phase === "build" || phase === "done";

  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-6 rounded-[2rem] bg-brand/30 blur-3xl" />
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0C2422] p-5 shadow-2xl">
        {/* Voice capture */}
        <div className="flex items-center gap-4 rounded-2xl bg-white/5 p-4">
          <MicOrb active={listening} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-light/70">
              {listening ? "Escuchando…" : "Dictado recibido"}
            </p>
            <Waveform active={listening} className="mt-1" />
          </div>
        </div>

        {/* Transcript */}
        <p className="mt-4 min-h-[3.25rem] text-[15px] leading-relaxed text-white">
          <span className="text-brand-light">“</span>
          {SPOKEN.slice(0, phase === "listen" ? 0 : typed)}
          {phase === "type" && <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-brand-light" />}
          {phase !== "listen" && phase !== "type" && <span className="text-brand-light">”</span>}
        </p>

        {/* AI result */}
        <div className="mt-4 rounded-2xl bg-white p-4 text-ink">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Presupuesto generado</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-semibold text-[#0E5442]">
              <Sparkles className="size-3" /> IA
            </span>
          </div>
          <div className="mt-3 min-h-[8.5rem] space-y-2 text-sm">
            <AnimatePresence mode="popLayout">
              {phase === "think" && (
                <motion.div key="think" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
                  {[80, 64, 72].map((w) => (
                    <div key={w} className="h-4 animate-pulse rounded bg-page" style={{ width: `${w}%` }} />
                  ))}
                  <p className="pt-1 text-xs font-medium text-brand">Creando materiales y mano de obra…</p>
                </motion.div>
              )}
              {showLines &&
                LINES.map(([name, price], i) => (
                  <motion.div
                    key={name}
                    initial={reduce ? false : { opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: reduce ? 0 : i * 0.35, duration: 0.35 }}
                    className="flex justify-between border-b border-line pb-2"
                  >
                    <span>{name}</span>
                    <span className="tabular text-ink-muted">{price}</span>
                  </motion.div>
                ))}
            </AnimatePresence>
          </div>
          <motion.div
            animate={{ opacity: phase === "done" ? 1 : 0.35 }}
            className="mt-3 flex items-end justify-between rounded-xl bg-brand-light p-3"
          >
            <span className="text-sm font-medium text-[#0E5442]">Total con IVA (21%)</span>
            <span className="tabular font-heading text-2xl font-bold text-[#0E5442]">{phase === "done" ? TOTAL : "—"}</span>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
