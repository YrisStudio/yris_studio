"use client";

import { useState } from "react";
import { Hand, Moon, Sun } from "lucide-react";
import ObjectView, { type Size } from "@/components/three/ObjectView";
import { persoImage, type PersoProduct, type PersoValues } from "@/lib/perso";
import { useTheme } from "@/lib/theme";

const cm = (mm: number) => (mm / 10).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const sizeText = (s: Size) => [s.w, s.h, s.d].filter((v): v is number => !!v).map(cm).join(" × ") + " cm";

// Le plateau : l'objet en grand, et le bouton qui va avec lui (lumière du photophore, côté des prénoms croisés).
export default function Stage({ product, values, className = "" }: { product: PersoProduct; values: PersoValues; className?: string }) {
  const { model, text, text2, sample, sample2 } = product.preview;
  const [size, setSize] = useState<Size | null>(null);
  // Photophore : allumé d'office si le site est en mode nuit, puis au choix du visiteur.
  const dark = useTheme() === "nuit";
  const [chosen, setChosen] = useState<boolean | null>(null);
  const night = model === "photophore" && (chosen ?? dark);
  const [side, setSide] = useState<0 | 1>(0);
  const [touched, setTouched] = useState(false);
  const names = [values[text] || sample, text2 ? values[text2] || sample2 || "" : ""];
  // On écrit le deuxième prénom : l'objet montre ce côté-là, et inversement.
  const [seen, setSeen] = useState(names);
  if (model === "croises" && (seen[0] !== names[0] || seen[1] !== names[1])) {
    setSeen(names);
    setSide(seen[1] !== names[1] ? 1 : 0);
  }
  const pill = "absolute bottom-4 left-1/2 z-10 -translate-x-1/2";

  return (
    <div
      data-apercu
      onPointerDown={() => setTouched(true)}
      className={`relative overflow-hidden transition-colors duration-900 ${night ? "bg-[#0d100f] text-white" : "bg-panel"} ${className}`}
    >
      <ObjectView
        product={product}
        values={values}
        label={`Aperçu 3D : ${product.name} ${names.filter(Boolean).map((n) => `« ${n} »`).join(" et ")}`}
        idle={!touched && model !== "croises"}
        night={night}
        side={model === "croises" ? side : null}
        onSize={setSize}
        foot={54}
        className="size-full"
        poster={
          // eslint-disable-next-line @next/next/no-img-element -- image fixe déjà optimisée, le temps que la 3D arrive
          <img src={persoImage(product)} alt="" className="size-full object-contain px-[6%] pb-14 pt-4" />
        }
      />
      {size && size.w > 0 && (
        <span className={`pointer-events-none absolute right-4 top-4 rounded-full px-3 py-1 text-[14px] tabular-nums ${night ? "bg-white/10 text-white/70" : "bg-lift/80 text-muted"}`}>
          {sizeText(size)}
        </span>
      )}

      {model === "photophore" ? (
        <button
          type="button"
          role="switch"
          aria-checked={night}
          onClick={() => setChosen(!night)}
          className={`${pill} inline-flex items-center gap-2.5 whitespace-nowrap rounded-full px-5 py-3 text-[16px] font-semibold shadow-[0_6px_24px_rgb(18_22_20/0.14)] transition active:scale-[0.98] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${night ? "bg-white text-[#121614] hover:bg-white/90" : "bg-fg text-bg hover:opacity-90"}`}
        >
          {night ? <Sun size={19} aria-hidden /> : <Moon size={19} aria-hidden />}
          {night ? "Rallumer la pièce" : "Éteindre la lumière"}
        </button>
      ) : model === "croises" ? (
        <div role="group" aria-label="Côté montré" className={`${pill} flex max-w-[calc(100%-2rem)] rounded-full bg-lift p-1 shadow-[0_6px_24px_rgb(18_22_20/0.12)]`}>
          {names.map((n, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={side === i}
              onClick={() => setSide(i as 0 | 1)}
              className="truncate rounded-full px-5 py-2.5 text-[16px] font-semibold text-muted transition focus-visible:outline-3 focus-visible:outline-accent aria-pressed:bg-fg aria-pressed:text-bg"
            >
              {n}
            </button>
          ))}
        </div>
      ) : (
        <p
          className={`${pill} pointer-events-none inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-lift/80 px-4 py-2 text-[15px] text-muted transition-opacity duration-500 ${touched ? "opacity-0" : ""}`}
        >
          <Hand size={17} aria-hidden /> {model === "chaine" ? "Attrapez-la et secouez" : "Faites-le tourner"}
        </p>
      )}
    </div>
  );
}
