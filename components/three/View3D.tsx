"use client";

// Une scène 3D dans une page : rien n'est téléchargé tant qu'elle n'approche pas de l'écran, et elle s'arrête
// dès qu'elle en sort. Sans WebGL, l'image fixe passée en `poster` reste simplement en place.
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Face } from "./font";
import type { Player, View } from "./engine";

type Runtime = typeof import("./runtime");
export type Kit = { rt: Runtime; sh: NonNullable<ReturnType<Runtime["engine"]>>; face: Face };

let kit: Promise<Kit | null> | null = null;
export function loadKit() {
  kit ??= import("./runtime")
    .then(async (rt) => {
      rt.wake();
      const font = rt.loadFace();
      await new Promise((ok) => setTimeout(ok)); // la page respire entre deux étapes
      const sh = rt.engine(), face = await font;
      return sh && { rt, sh, face };
    })
    .catch(() => {
      kit = null; // réseau coupé : on réessaiera à la prochaine scène
      return null;
    });
  return kit;
}

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const idle = (cb: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(cb, { timeout: 900 }) : setTimeout(cb, 200));

// ready : false tant que la scène n'est pas complète, l'image fixe reste alors devant.
// begin : la scène vient d'apparaître dans la page, le mouvement peut commencer.
export type ScenePlayer = Player & { aspect: number; height?: number; ready?: boolean; begin?(): void; dispose(): void };
export type Scene<P> = { player: P; view: View; face: Face; rt: Runtime };

// `make` crée le lecteur avec son contenu de départ : la première image dessinée est déjà la bonne.
export function useScene<P extends ScenePlayer>(make: (k: Kit, el: HTMLElement) => P | Promise<P>, near = 500) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<Scene<P> | null>(null);
  const [drawn, setDrawn] = useState(false);
  const create = useEffectEvent(make);

  useEffect(() => {
    const el = box.current, c = canvas.current;
    if (!el || !c) return;
    let dead = false, asked = false, seen = false;
    let live: { player: P; view: View } | null = null;
    const start = async () => {
      const k = await loadKit();
      if (dead || !k) return;
      const player = await create(k, el);
      if (dead) {
        player.dispose();
        return player.stage.dispose();
      }
      const view = new k.rt.View(c, player);
      const { width, height } = el.getBoundingClientRect();
      player.aspect = width / Math.max(1, height);
      player.height = height;
      view.onDraw = () => {
        if (player.ready === false) return;
        view.onDraw = undefined;
        setDrawn(true);
      };
      view.resize(width, height);
      view.show(seen);
      live = { player, view };
      setScene({ player, view, face: k.face, rt: k.rt });
    };
    const soon = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || asked) return;
        asked = true;
        soon.disconnect();
        idle(start);
      },
      { rootMargin: `${near}px` },
    );
    const shown = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      live?.view.show(seen);
    });
    const size = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (!live || !width || !height) return;
      live.player.aspect = width / height;
      live.player.height = height;
      live.view.resize(width, height);
    });
    soon.observe(el);
    shown.observe(el);
    size.observe(el);
    return () => {
      dead = true;
      for (const o of [soon, shown, size]) o.disconnect();
      live?.player.dispose();
      live?.view.dispose();
    };
  }, [near]);

  useEffect(() => {
    if (!scene || !drawn) return;
    scene.player.begin?.();
    scene.view.touch();
  }, [scene, drawn]);

  return { box, canvas, scene, drawn };
}

// Cadre commun : l'image fixe dessous, le canvas qui apparaît en fondu dessus. L'image s'efface un peu après :
// l'objet reste plein pendant tout le passage.
export function Frame({
  box,
  canvas,
  drawn,
  poster,
  className = "",
  children,
  ...rest
}: {
  box: React.RefObject<HTMLDivElement | null>;
  canvas: React.RefObject<HTMLCanvasElement | null>;
  drawn: boolean;
  poster?: React.ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div ref={box} className={`relative ${className}`} {...rest}>
      {poster && <div className={`absolute inset-0 transition-opacity delay-150 duration-350 ${drawn ? "opacity-0" : ""}`}>{poster}</div>}
      <canvas ref={canvas} aria-hidden className={`absolute inset-0 size-full transition-opacity duration-350 ${drawn ? "" : "opacity-0"}`} />
      {children}
    </div>
  );
}
