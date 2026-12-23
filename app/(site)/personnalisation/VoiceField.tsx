"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Upload } from "lucide-react";
import { decodeVoice, encodeVoice, FRAME, loudness, measureFile, shapeVoice, VOICE_SECONDS } from "@/lib/voix";

type Step = "idle" | "wait" | "rec";

const TOO_SOFT = "On n'a presque rien entendu. Parlez un peu plus fort, plus près du micro.";

// Enregistre quelques mots et n'en garde que la forme. Le vase pousse pendant qu'on parle.
// compact : sur l'accueil, juste le micro.
export default function VoiceField({ value, onChange, color, compact = false }: { value: string; onChange: (v: string) => void; color: string; compact?: boolean }) {
  const [step, setStep] = useState<Step>("idle");
  const [part, setPart] = useState(0); // avancement de 0 à 1
  const [error, setError] = useState("");
  const stop = useRef<(() => void) | null>(null); // abandonne, sans rien garder
  const finish = useRef<() => void>(() => {}); // termine et garde la forme
  useEffect(() => () => stop.current?.(), []);

  async function record() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Ce navigateur ne donne pas accès au micro. Vous pouvez importer un message vocal.");
      return;
    }
    setStep("wait");
    const before = value;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      setStep("idle");
      setError("Le micro n'est pas autorisé. Touchez l'icône à gauche de l'adresse du site pour l'activer, ou importez un message vocal.");
      return;
    }
    const ctx = new AudioContext();
    await ctx.resume();
    const mic = ctx.createAnalyser();
    mic.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(mic);
    const buffer = new Float32Array(mic.fftSize), frames: number[] = [], t0 = performance.now();
    let raf = 0, drawn = 0, open = true;

    const end = (keep: boolean) => {
      if (!open) return;
      open = false;
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      stop.current = null;
      if (!keep) return;
      const shape = shapeVoice(frames);
      onChange(shape ? encodeVoice(shape) : before);
      if (!shape) setError(TOO_SOFT);
      setStep("idle");
      setPart(0);
    };
    stop.current = () => end(false);
    finish.current = () => end(true);

    const tick = (now: number) => {
      const s = (now - t0) / 1000;
      mic.getFloatTimeDomainData(buffer);
      const v = loudness(buffer);
      while (frames.length < Math.min(s, VOICE_SECONDS) / FRAME) frames.push(v);
      setPart(Math.min(1, s / VOICE_SECONDS));
      if (now - drawn > 130) {
        drawn = now;
        const live = shapeVoice(frames, Math.min(1, s / VOICE_SECONDS));
        if (live) onChange(encodeVoice(live));
      }
      if (s >= VOICE_SECONDS) end(true);
      else raf = requestAnimationFrame(tick);
    };
    setStep("rec");
    raf = requestAnimationFrame(tick);
  }

  async function load(file: File | undefined) {
    if (!file) return;
    setError("");
    setStep("wait");
    try {
      const shape = shapeVoice(await measureFile(file));
      if (shape) onChange(encodeVoice(shape));
      else setError(TOO_SOFT);
    } catch {
      setError("Ce fichier n'est pas lisible ici. Essayez un message vocal en M4A, MP3 ou WAV.");
    }
    setStep("idle");
  }

  const rec = step === "rec", done = value.length > 0 && !rec;
  const levels = done ? decodeVoice(value) : null;

  return (
    <div>
      {!compact && <p className="rond text-[17px] font-semibold">La voix</p>}
      <div className={`flex items-center gap-4 rounded-3xl p-3.5 ${compact ? "bg-bg" : "mt-3 bg-panel"}`}>
        <button
          type="button"
          data-voix
          onClick={() => (rec ? finish.current() : record())}
          disabled={step === "wait"}
          aria-label={rec ? "Arrêter l'enregistrement" : done ? "Refaire l'enregistrement" : "Enregistrer une voix"}
          className="relative grid size-16 shrink-0 place-items-center rounded-full bg-fg text-bg transition hover:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-95 disabled:opacity-60"
        >
          {rec && (
            <svg viewBox="0 0 72 72" className="absolute -inset-1 -rotate-90" aria-hidden>
              <circle cx="36" cy="36" r="34" fill="none" stroke="var(--color-cta)" strokeWidth="4" strokeLinecap="round" pathLength={1} strokeDasharray={`${part} 2`} />
            </svg>
          )}
          {rec ? <Square size={20} fill="currentColor" aria-hidden /> : <Mic size={26} aria-hidden />}
        </button>
        <div className="min-w-0 flex-1" aria-live="polite">
          {rec ? (
            <>
              <p className="rond font-semibold">On vous écoute…</p>
              <p className="text-[15px] text-muted">Encore {Math.max(0, Math.ceil(VOICE_SECONDS * (1 - part)))} s. Regardez le vase pousser.</p>
            </>
          ) : levels ? (
            <>
              <div className="flex h-9 items-center gap-[2px]" aria-hidden>
                {levels.map((v, i) => (
                  <span key={i} className="min-w-0 flex-1 rounded-full" style={{ height: `${12 + v * 88}%`, background: color }} />
                ))}
              </div>
              <p className="mt-1.5 text-[15px] text-muted">C&apos;est votre voix. Touchez le micro pour la refaire.</p>
            </>
          ) : (
            <>
              <p className="rond font-semibold">{step === "wait" ? "Un instant…" : "Dites quelques mots"}</p>
              <p className="text-[15px] leading-snug text-muted">{compact ? "Le son reste sur votre appareil." : `« Je t'aime maman », un rire, un prénom. ${VOICE_SECONDS} secondes au plus.`}</p>
            </>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[15px] text-red-700">
          {error}
        </p>
      )}
      {!compact && <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[15px]">
        <label className="inline-flex cursor-pointer items-center gap-2 font-medium underline-offset-4 hover:underline has-[:focus-visible]:underline">
          <Upload size={17} aria-hidden /> Importer un message vocal
          <input type="file" accept="audio/*,video/mp4" className="sr-only" onChange={(e) => (void load(e.target.files?.[0]), (e.target.value = ""))} />
        </label>
        <span className="text-muted">Le son reste sur votre appareil.</span>
      </div>}
    </div>
  );
}
