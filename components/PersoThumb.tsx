"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ObjectView from "@/components/three/ObjectView";
import { loadKit } from "@/components/three/View3D";
import { checkValues, defaultValues, persoImage, type PersoProduct, type PersoValues } from "@/lib/perso";
import { usePrenom } from "@/lib/prenom";

// Photos prises l'une après l'autre, quand le navigateur est libre : la page reste fluide.
const shots = new Map<string, Promise<string | null>>();
let line: Promise<unknown> = Promise.resolve();
const rest = () => new Promise<void>((ok) => ("requestIdleCallback" in window ? window.requestIdleCallback(() => ok(), { timeout: 600 }) : setTimeout(ok, 60)));

function shoot(product: PersoProduct, values: PersoValues) {
  const key = product.id + JSON.stringify(values);
  let shot = shots.get(key);
  if (!shot) {
    shot = line.then(async () => {
      await rest();
      const kit = await loadKit();
      return kit ? kit.rt.snapshot(product, values, 480) : null;
    });
    line = shot.catch(() => null);
    shots.set(key, shot);
    if (shots.size > 60) shots.delete(shots.keys().next().value!);
  }
  return shot;
}

// L'objet avec les réglages de départ, au nom du visiteur s'il en a donné un.
export function useNamed(product: PersoProduct) {
  const prenom = usePrenom();
  return useMemo(() => {
    const main = product.options.find((o) => o.kind === "text");
    const named = main?.kind === "text" && !!main.mine && !!prenom;
    const values = defaultValues(product);
    if (named) values[main.id] = prenom.slice(0, main.max).trimEnd();
    return { values, named };
  }, [product, prenom]);
}

// Vignette d'un objet : photo fixe, refaite avec le prénom du visiteur, et l'objet s'anime quand on passe dessus.
export default function PersoThumb({ product, live = true, className = "" }: { product: PersoProduct; live?: boolean; className?: string }) {
  const { values, named } = useNamed(product);
  const box = useRef<HTMLDivElement>(null);
  const [shot, setShot] = useState<{ of: PersoValues; src: string } | null>(null);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!named || !el) return;
    let alive = true, timer: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        // On attend que la frappe soit finie.
        timer = setTimeout(async () => {
          const ready = checkValues(product, { ...values, ...(product.preview.text2 && !values[product.preview.text2] ? { [product.preview.text2]: product.preview.sample2 } : {}) });
          const src = await shoot(product, ready ?? values);
          if (alive && src) setShot({ of: values, src });
        }, 450);
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => {
      alive = false;
      clearTimeout(timer);
      io.disconnect();
    };
  }, [product, values, named]);

  // Survol à la souris : l'objet devient vivant. Au doigt, la photo suffit.
  useEffect(() => {
    const card = box.current?.closest("a, button, [data-carte]");
    if (!live || !card || !matchMedia("(hover: hover) and (min-width: 768px)").matches) return;
    let t: ReturnType<typeof setTimeout>;
    const on = () => (t = setTimeout(() => setHover(true), 90));
    const off = () => {
      clearTimeout(t);
      setHover(false);
    };
    card.addEventListener("pointerenter", on);
    card.addEventListener("pointerleave", off);
    return () => {
      off();
      card.removeEventListener("pointerenter", on);
      card.removeEventListener("pointerleave", off);
    };
  }, [live]);

  return (
    <div ref={box} className={`lueur relative ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- photo prise par le site, déjà à la bonne taille */}
      <img src={named && shot ? shot.src : persoImage(product)} alt="" width={640} height={640} loading="lazy" className="size-full object-contain" />
      {hover && <ObjectView product={product} values={values} label="" idle still props={false} className="!absolute inset-0 bg-panel" />}
    </div>
  );
}
