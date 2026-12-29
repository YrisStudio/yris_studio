"use client";

import { useEffect, useRef, useState } from "react";
import { calm, Frame, useScene } from "@/components/three/View3D";

const steps = [
  { n: 1, text: "Un prototype, pour valider la forme et l'assemblage." },
  { n: 10, text: "Une présérie, pour tester sur le terrain." },
  { n: 50, text: "Une petite série, sans moule à payer." },
  { n: 100, text: "La production, et le même fichier prêt pour le réassort." },
];

// La même pièce, à l'unité puis en série : on choisit la quantité, la table se remplit.
export default function Series() {
  const [level, setLevel] = useState(0);
  const { box, canvas, scene, drawn } = useScene(({ rt, sh }) => {
    const p = new rt.BatchPlayer(sh.env, 128);
    p.still = calm();
    return p;
  });
  useEffect(() => {
    if (!scene) return;
    scene.player.fill(level);
    scene.view.touch();
  }, [scene, level]);

  // La première fois, la série se remplit toute seule, jusqu'à ce qu'on choisisse soi-même.
  const chosen = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!el || !scene || calm()) return;
    let t: ReturnType<typeof setInterval>;
    const io = new IntersectionObserver(
      ([e]) => {
        clearInterval(t);
        if (!e.isIntersecting || chosen.current) return;
        t = setInterval(() => {
          if (chosen.current) return clearInterval(t);
          setLevel((l) => {
            if (l < steps.length - 1) return l + 1;
            clearInterval(t);
            chosen.current = true;
            return l;
          });
        }, 1900);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      clearInterval(t);
      io.disconnect();
    };
  }, [box, scene]);

  return (
    <div className="relative mt-12 overflow-hidden rounded-tile bg-panel text-center sm:mt-16">
      <Frame box={box} canvas={canvas} drawn={drawn} role="img" aria-label={`${steps[level].n} équerre${level ? "s" : ""} de fixation imprimée${level ? "s" : ""} en 3D`} className="lueur h-[380px] w-full sm:h-[560px]" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 px-5 pb-6 sm:pb-8">
        <div role="group" aria-label="Quantité" className="flex rounded-full bg-lift p-1 shadow-[0_6px_24px_rgb(18_22_20/0.1)]">
          {steps.map((s, i) => (
            <button
              key={s.n}
              type="button"
              aria-pressed={level === i}
              onClick={() => {
                chosen.current = true;
                setLevel(i);
              }}
              className="min-w-14 rounded-full px-4 py-2.5 text-[16px] font-semibold tabular-nums text-muted transition focus-visible:outline-3 focus-visible:outline-accent aria-pressed:bg-fg aria-pressed:text-bg sm:min-w-18"
            >
              {s.n}
            </button>
          ))}
        </div>
        <p className="min-h-[3em] text-muted sm:min-h-0" aria-live="polite">
          {steps[level].text}
        </p>
      </div>
    </div>
  );
}
