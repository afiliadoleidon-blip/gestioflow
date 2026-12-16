import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// Minimal typing for the Web Speech API (not in lib.dom for all browsers).
interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Native browser dictation (es-ES). Appends final transcripts via onText. */
export function VoiceButton({ onText, className, testId = "voice-dictate-button" }: { onText: (t: string) => void; className?: string; testId?: string }) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const supported = typeof window !== "undefined" && !!getCtor();

  useEffect(() => () => recRef.current?.stop(), []);

  const toggle = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = getCtor();
    if (!Ctor) {
      toast.error("Tu navegador no admite dictado por voz. Prueba con Chrome, Edge o Safari.");
      return;
    }
    const rec = new Ctor();
    rec.lang = "es-ES";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) text += e.results[i][0].transcript;
      if (text.trim()) onText(text.trim());
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") toast.error("Permite el acceso al micrófono para dictar.");
      else if (e.error !== "no-speech" && e.error !== "aborted") toast.error("Error en el dictado por voz.");
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
    toast("Escuchando… habla con naturalidad", { duration: 2000 });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      data-testid={testId}
      aria-label={listening ? "Detener dictado" : "Dictar por voz"}
      title={supported ? "Dictado por voz (navegador)" : "Dictado no disponible en este navegador"}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-[background-color,color,transform] active:scale-[0.97]",
        listening ? "animate-pulse-ring border-red-300 bg-red-50 text-red-700" : "border-line bg-white text-ink hover:bg-brand-subtle",
        className,
      )}
    >
      {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
      {listening ? "Detener" : "Dictar"}
    </button>
  );
}
