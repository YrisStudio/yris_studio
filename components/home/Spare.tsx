"use client";

import { useEffect, useRef, useState } from "react";
import { PrimaryLink } from "@/components/ui";
import { Frame, useScene } from "@/components/three/View3D";

// La pièce introuvable : on la remplace d'un geste, et la mécanique repart.
export default function Spare() {
  const [fixed, setFixed] = useState(false);
  const { box, canvas, scene, drawn } = useScene(({ rt, sh }) => new rt.GearPlayer(sh.env));
  useEffect(() => {
    if (!scene) return;
    scene.player.repair(fixed);
    scene.view.touch();
  }, [scene, fixed]);

  // La première fois qu'on arrive dessus, la réparation se joue toute seule.
  const chosen = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!el || !scene) return;
    let t: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(t);
        if (!e.isIntersecting || chosen.current) return;
        t = setTimeout(() => {
          io.disconnect();
          if (!chosen.current) setFixed(true);
        }, 2600);
      },
      { threshold: 0.7 },
    );
    io.observe(el);
    return () => {
      clearTimeout(t);
      io.disconnect();
    };
  }, [box, scene]);

  return (
    <div className="grid overflow-hidden rounded-tile bg-panel lg:grid-cols-[1fr_1.2fr]">
      <div className="flex flex-col justify-center p-7 sm:p-12">
        <h2 className="titre text-[34px] sm:text-[52px]">La pièce introuvable, refaite.</h2>
        <p className="mt-4 max-w-[44ch] text-[18px] text-muted">
          Une dent cassée, un clip perdu, un bouton qui n&apos;existe plus. Envoyez une photo avec ses mesures : on la redessine et on l&apos;imprime.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
          <PrimaryLink href="/demande?type=sur-mesure">Envoyer une photo</PrimaryLink>
          <span className="text-muted">Devis gratuit, sous 48 heures</span>
        </div>
      </div>
      <div className="relative">
        <Frame box={box} canvas={canvas} drawn={drawn} role="img" aria-label={fixed ? "Engrenage vert neuf, imprimé en 3D, qui tourne sans accroc" : "Engrenage cassé, trois dents manquent"} className="lueur h-[300px] w-full sm:h-[460px]" />
        <div role="group" aria-label="État de la pièce" className="absolute bottom-6 left-1/2 flex -translate-x-1/2 rounded-full bg-lift p-1 shadow-[0_6px_24px_rgb(18_22_20/0.1)]">
          {["Cassée", "Refaite"].map((l, i) => (
            <button
              key={l}
              type="button"
              aria-pressed={fixed === !!i}
              onClick={() => {
                chosen.current = true;
                setFixed(!!i);
              }}
              className="rounded-full px-5 py-2.5 text-[16px] font-semibold text-muted transition focus-visible:outline-3 focus-visible:outline-accent aria-pressed:bg-fg aria-pressed:text-bg"
            >
              {l}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
