"use client";

import { useEffect, useMemo, useRef } from "react";
import type { PersoProduct, PersoValues } from "@/lib/perso";
import { modelInput, modelLook } from "./input";
import type { Built } from "./models";
import { calm, Frame, useScene } from "./View3D";

export type Size = { w: number; h: number; d?: number };

// Où se trouve l'image fixe (un carré) dans la vue : la 3D démarre exactement dessus, sans saut.
function stillBox(el: HTMLElement) {
  const img = el.querySelector("img");
  if (!img) return null;
  const a = el.getBoundingClientRect(), r = img.getBoundingClientRect(), c = getComputedStyle(img);
  const [top, right, bottom, left] = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(parseFloat);
  const w = r.width - left - right, h = r.height - top - bottom;
  return w > 0 && h > 0 ? { x: r.left - a.left + left + w / 2, y: r.top - a.top + top + h / 2, s: Math.min(w, h) } : null;
}

// Un objet personnalisable en 3D : il suit les choix en direct et se tourne au doigt (ou aux flèches du clavier).
export default function ObjectView({
  product,
  values,
  label,
  idle = false,
  props = true,
  night = false,
  side = null,
  margin,
  foot,
  poster,
  still = false,
  onSize,
  className = "",
}: {
  product: PersoProduct;
  values: PersoValues;
  label: string;
  idle?: boolean; // balancement au repos
  props?: boolean; // crayons, bougie : mise en scène
  night?: boolean;
  side?: 0 | 1 | null;
  margin?: number;
  foot?: number; // pixels à laisser libres en bas de la vue
  poster?: React.ReactNode;
  still?: boolean; // ne répond pas aux gestes
  onSize?: (s: Size) => void;
  className?: string;
}) {
  const input = useMemo(() => modelInput(product, values), [product, values]);
  const look = useMemo(() => modelLook(product, values), [product, values]);
  // Seule la forme demande une reconstruction ; une couleur se change sur l'objet en place.
  const shape = JSON.stringify({ ...input, values: Object.fromEntries(product.options.filter((o) => o.kind !== "color").map((o) => [o.id, values[o.id]])) });
  const built = useRef(shape);

  const { box, canvas, scene, drawn } = useScene(async ({ rt, sh, face }, el) => {
    const p = new rt.ObjectPlayer(sh.env, { props, margin, foot });
    built.current = shape;
    p.show(await new Promise<Built>((done) => rt.forge({ who: p, face, input, done })), face, input, look);
    p.play(idle && !calm(), night, side);
    p.from = calm() ? null : stillBox(el);
    return p;
  });

  // Nouvelle forme : elle se fabrique à part, l'objet en place reste vivant en attendant.
  useEffect(() => {
    if (!scene || built.current === shape) return;
    built.current = shape;
    const { rt, face, player, view } = scene;
    const done = (b: Built) => {
      player.show(b, face, input);
      view.touch();
      onSize?.(sizeOf(b));
    };
    rt.forge({ who: player, face, input, done, near: () => view.visible });
  }, [scene, shape, input, onSize]);

  useEffect(() => {
    if (!scene) return;
    scene.player.item.colors(look);
    scene.view.touch();
  }, [scene, look]);

  useEffect(() => {
    if (!scene) return;
    scene.player.play(idle && !calm(), night, side);
    scene.view.touch();
  }, [scene, idle, night, side]);

  useEffect(() => {
    if (scene) onSize?.(sizeOf(scene.player.item.built));
  }, [scene, onSize]);

  // Gestes : on attrape la chaîne, on tourne tout le reste.
  const hold = useRef<{ x: number; y: number; chain: boolean } | null>(null);
  const at = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const move = (e: React.PointerEvent) => {
    if (!scene) return;
    const p = at(e), { player, view } = scene;
    if (hold.current?.chain) player.item.grab(player.aim(p.x * 2 - 1, 1 - p.y * 2));
    else if (hold.current) player.drag(p.x - hold.current.x, (p.y - hold.current.y) * 0.8);
    else if (product.preview.model === "chaine" && e.pointerType === "mouse") {
      const q = player.aim(p.x * 2 - 1, 1 - p.y * 2);
      if (q) player.item.brush(q, e.movementX * 9, -e.movementY * 9);
    } else return;
    if (hold.current) Object.assign(hold.current, p);
    view.touch();
  };
  const drop = () => {
    if (!hold.current || !scene) return;
    hold.current = null;
    scene.player.item.grab(null);
    scene.player.release();
    scene.view.touch();
  };

  return (
    <Frame
      box={box}
      canvas={canvas}
      drawn={drawn}
      poster={poster}
      role="img"
      aria-label={label}
      tabIndex={still ? undefined : 0}
      className={`${night ? "" : "lueur"} ${still ? "" : "cursor-grab touch-pan-y select-none outline-none focus-visible:ring-2 focus-visible:ring-accent active:cursor-grabbing"} ${className}`}
      {...(!still && {
        onPointerDown: (e) => {
          if (!scene || (e.pointerType === "mouse" && e.button)) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = at(e), chain = product.preview.model === "chaine";
          hold.current = { ...p, chain };
          if (chain) scene.player.item.grab(scene.player.aim(p.x * 2 - 1, 1 - p.y * 2));
          scene.view.touch();
        },
        onPointerMove: move,
        onPointerUp: drop,
        onPointerCancel: drop,
        onKeyDown: (e) => {
          const k = { ArrowLeft: [-0.06, 0], ArrowRight: [0.06, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key];
          if (!k || !scene) return;
          e.preventDefault();
          scene.player.drag(k[0], k[1]);
          scene.player.release();
          scene.view.touch();
        },
      })}
    />
  );
}

const sizeOf = (b: { w: number; h: number; d?: number } | null): Size => ({ w: b?.w ?? 0, h: b?.h ?? 0, d: b?.d });
