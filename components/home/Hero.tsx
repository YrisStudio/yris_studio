"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToday } from "@/components/Delivery";
import NameInput from "@/components/NameInput";
import { calm, Frame, useScene } from "@/components/three/View3D";
import { mainBtn } from "@/components/ui";
import { moments, nextMoments } from "@/lib/moments";
import { fromPrice, PERSO_QUOTE, persoById, persoHref } from "@/lib/perso";
import { usePrenom } from "@/lib/prenom";
import { useTheme } from "@/lib/theme";

const NAMES = ["Léa", "Gabriel", "Inès", "Louis", "Emma"];

export default function Hero() {
  const router = useRouter();
  const prenom = usePrenom();
  const [demo, setDemo] = useState(NAMES[0]);
  const [typed, setTyped] = useState(NAMES[0]);
  const [held, setHeld] = useState(false); // le visiteur a pris la main
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null);
  const shown = prenom.trim() || demo;
  const night = useTheme() === "nuit";

  const { box, canvas, scene, drawn } = useScene(({ rt, sh, face }) => {
    const p = new rt.FamilyPlayer(sh.env);
    p.lights(night);
    p.set(face, shown);
    p.onHover = (id, x, y) => setTip(id ? { id, x, y } : null);
    return p;
  }, 200);

  const last = useRef(shown);
  useEffect(() => {
    if (!scene || last.current === shown) return;
    last.current = shown;
    scene.player.set(scene.face, shown);
    scene.view.touch();
  }, [scene, shown]);

  // Le site passe en mode nuit : la pièce s'assombrit et le photophore s'allume.
  useEffect(() => {
    if (!scene) return;
    scene.player.lights(night);
    scene.view.touch();
  }, [scene, night]);

  // Tant que personne n'écrit, la page se présente toute seule : un prénom se tape, les objets changent.
  useEffect(() => {
    if (held || prenom || !scene || calm()) return;
    let i = 0, timer: ReturnType<typeof setTimeout>, dead = false;
    const wait = (ms: number) => new Promise<void>((ok) => (timer = setTimeout(ok, ms)));
    (async () => {
      while (!dead) {
        await wait(3400);
        if (dead || document.hidden || !scene.view.visible) continue;
        const next = NAMES[++i % NAMES.length];
        for (let k = 1; k <= next.length && !dead; k++) {
          setTyped(next.slice(0, k));
          await wait(85);
        }
        if (!dead) setDemo(next);
      }
    })();
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, [held, prenom, scene]);

  const day = useToday(), moment = day ? nextMoments(1, new Date(day))[0] : null;
  // Dans les trois semaines qui précèdent un grand jour, la scène se décore d'elle-même en arrivant.
  const season = moment && moment.days <= 21 ? moment.id : null;
  useEffect(() => {
    if (!scene || !season || calm()) return;
    const t = setTimeout(() => {
      const m = moments.find((x) => x.id === season)!;
      scene.player.shower(m.shape, m.tints);
      scene.view.touch();
    }, 1600);
    return () => clearTimeout(t);
  }, [scene, season]);
  const hot = tip && persoById(tip.id);
  const down = useRef<{ x: number; y: number } | null>(null);
  const point = (e: React.PointerEvent, move = false) => {
    if (!scene) return null;
    const r = e.currentTarget.getBoundingClientRect();
    return scene.player.point(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, move ? { x: e.movementX * 7, y: -e.movementY * 7 } : undefined);
  };
  const go = () => document.getElementById("personnaliser")?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" });

  return (
    <section className="overflow-hidden">
      <div className="mx-auto w-full max-w-[1200px] px-5 pt-4 text-center sm:px-8 sm:pt-8">
        <div className="flex h-9 justify-center">
          {moment && (
            <button
              type="button"
              onClick={() => {
                scene?.player.shower(moment.shape, moment.tints);
                scene?.view.touch();
              }}
              title={`Voir la scène de ${moment.name}`}
              className="inline-flex animate-[rise_0.6s_cubic-bezier(0.22,1,0.36,1)_both] items-center gap-2 rounded-full bg-panel px-4 text-[15px] font-medium transition hover:bg-line focus-visible:outline-3 focus-visible:outline-accent active:scale-[0.97]"
            >
              <span className="size-2 rounded-full" style={{ background: moment.tints[0] }} aria-hidden />
              {moment.short} dans {moment.days} jour{moment.days > 1 ? "s" : ""}
            </button>
          )}
        </div>
        <h1 className="titre mt-3.5 text-[clamp(32px,9.6vw,44px)] leading-[1.03] sm:mt-4 sm:text-[60px] xl:text-[68px]">
          Écrivez un prénom.
          <br />
          On en fait un objet.
        </h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
          className="mx-auto mt-4 flex max-w-[600px] flex-col gap-2 sm:mt-6 sm:h-[68px] sm:flex-row sm:items-center sm:gap-2 sm:rounded-full sm:border sm:border-line-strong sm:bg-bg sm:p-2 sm:pl-0 sm:transition sm:focus-within:border-fg sm:focus-within:ring-3 sm:focus-within:ring-fg/10"
        >
          <NameInput
            id="prenom"
            placeholder={held ? "Votre prénom" : typed}
            onFocus={() => setHeld(true)}
            className="h-14 w-full rounded-full border border-line-strong bg-bg px-7 text-center text-[22px] focus:border-fg sm:h-full sm:flex-1 sm:border-0 sm:text-left sm:text-[24px]"
          />
          <button type="submit" className={`${mainBtn} h-13 shrink-0 px-7 text-[17px] sm:h-full`}>
            Commencer à personnaliser
          </button>
        </form>
      </div>

      <div className="relative mx-auto max-w-[1320px]">
        <Frame
          box={box}
          canvas={canvas}
          drawn={drawn}
          role="img"
          aria-label={`Quatre objets imprimés en 3D au prénom de ${shown} : un pot à crayons, une chaîne, un photophore et deux prénoms croisés`}
          className={`scene-accueil aspect-[390/420] w-full touch-pan-y select-none sm:mt-3 sm:aspect-auto sm:h-[clamp(400px,calc(100svh-404px),660px)] ${hot ? "cursor-pointer" : ""}`}
          onPointerMove={(e) => e.pointerType === "mouse" && point(e, true)}
          onPointerLeave={() => scene?.player.leave()}
          onPointerDown={(e) => {
            down.current = { x: e.clientX, y: e.clientY };
            point(e);
          }}
          onPointerUp={(e) => {
            const d = down.current, id = point(e), p = id && persoById(id);
            down.current = null;
            if (p && d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) router.push(persoHref(p));
          }}
          poster={
            <picture>
              <source media="(min-width: 640px)" srcSet="/perso/accueil.webp" />
              <img src="/perso/accueil-tel.webp" alt="" fetchPriority="high" className="size-full object-contain" />
            </picture>
          }
        >
          {hot && tip && (
            <span
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full bg-fg px-4 py-2 text-[15px] font-medium text-bg"
              style={{ left: `${Math.min(88, Math.max(12, tip.x * 100))}%`, top: `${Math.max(9, tip.y * 100)}%` }}
            >
              {PERSO_QUOTE ? hot.name : `${hot.name} · ${fromPrice(hot)}`}
            </span>
          )}
        </Frame>
        {/* Les mêmes liens, pour le clavier et les lecteurs d'écran. */}
        <ul className="sr-only">
          {["pot", "chaine", "photophore", "prenoms-croises"].map((id) => (
            <li key={id}>
              <Link href={`/personnalisation/${id}`}>{persoById(id)!.name}</Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
