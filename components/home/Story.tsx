"use client";

import { useEffect, useRef, useState } from "react";
import Delivery from "@/components/Delivery";
import { Frame, useScene } from "@/components/three/View3D";
import { PERSO_QUOTE } from "@/lib/perso";
import { usePrenom } from "@/lib/prenom";

// Du prénom au colis : la scène suit le défilement. from : à partir d'où l'étape est racontée.
const STEPS = [
  { from: 0, title: "Vous écrivez un prénom", text: "Il devient un plan en trois dimensions, découpé en couches fines comme une feuille de papier." },
  { from: 0.13, title: "On l'imprime pour vous", text: PERSO_QUOTE ? "Une fois le devis accepté, la buse dépose le plastique couche par couche, dans vos couleurs." : "La buse dépose le plastique couche par couche, dans les couleurs que vous avez choisies." },
  { from: 0.61, title: "On le vérifie à la main", text: "Chaque pièce est contrôlée avant de partir. S'il y a un défaut, on recommence." },
  { from: 0.74, title: "Il part chez vous", text: "Colis suivi, ou retrait gratuit à l'atelier." },
];

export default function Story() {
  const prenom = usePrenom().trim() || "Léa";
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const { box, canvas, scene, drawn } = useScene(({ rt, sh, face }) => {
    const p = new rt.StoryPlayer(sh.env);
    p.set(face, prenom);
    return p;
  }, 900);

  const last = useRef(prenom);
  useEffect(() => {
    if (!scene || last.current === prenom) return;
    const t = setTimeout(() => {
      last.current = prenom;
      scene.player.set(scene.face, prenom);
      scene.view.touch();
    }, 300);
    return () => clearTimeout(t);
  }, [scene, prenom]);

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = root.current?.getBoundingClientRect();
      if (!r) return;
      const p = Math.min(1, Math.max(0, -r.top / (r.height - window.innerHeight)));
      setStep(STEPS.findLastIndex((s) => p >= s.from));
      if (scene?.player.seek(p)) scene.view.touch();
    };
    const on = () => {
      raf ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [scene]);

  return (
    <section id="fonctionnement" ref={root} className="relative h-[300vh] lg:h-[330vh]">
      <div className="sticky top-0 flex h-svh flex-col overflow-hidden pt-16 lg:justify-center">
        <Frame
          box={box}
          canvas={canvas}
          drawn={drawn}
          className="min-h-0 flex-1 [mask-image:linear-gradient(to_bottom,transparent,#000_10%,#000_84%,transparent)] lg:!absolute lg:bottom-0 lg:left-[44%] lg:right-0 lg:top-16 lg:[mask-composite:intersect] lg:[mask-image:linear-gradient(to_right,transparent,#000_24%),linear-gradient(to_bottom,transparent,#000_10%,#000_90%,transparent)]"
        />
        <div className="relative mx-auto w-full max-w-[1200px] px-5 sm:px-8">
          <div className="pb-9 lg:w-[44%] lg:pb-0">
            <h2 className="titre mb-6 text-[30px] sm:text-[44px] lg:mb-10 lg:text-[52px]">Du prénom au colis</h2>
            {/* Téléphone : une étape à la fois. Ordinateur : les quatre, celle du moment en avant. */}
            <ol className="grid lg:block lg:space-y-7">
              {STEPS.map((s, i) => (
                <li
                  key={s.title}
                  aria-current={step === i ? "step" : undefined}
                  className={`flex gap-4 transition-all duration-500 max-lg:col-start-1 max-lg:row-start-1 ${step === i ? "" : "max-lg:translate-y-2 max-lg:opacity-0 lg:opacity-35"}`}
                >
                  <span className={`rond grid size-9 shrink-0 place-items-center rounded-full text-[16px] font-bold tabular-nums transition-colors duration-500 ${step === i ? "bg-cta text-on-cta" : "bg-panel"}`}>{i + 1}</span>
                  <div className="pt-1">
                    <h3 className="rond text-[20px] font-semibold leading-tight tracking-[-0.02em]">{s.title}</h3>
                    <p className="mt-1.5 max-w-[42ch] text-muted">
                      {s.text}
                      {i === 3 && !PERSO_QUOTE && (
                        <>
                          {" "}
                          <span className="text-fg">
                            <Delivery before="Commandé aujourd'hui, il arrive " />.
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
