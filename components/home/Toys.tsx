"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Moon, Sun } from "lucide-react";
import VoiceField from "@/app/(site)/personnalisation/VoiceField";
import { useNamed } from "@/components/PersoThumb";
import ObjectView from "@/components/three/ObjectView";
import { calm } from "@/components/three/View3D";
import { fromPrice, PERSO_QUOTE, persoById, persoHref, persoImage, type PersoProduct, type PersoValues } from "@/lib/perso";
import { usePrenom } from "@/lib/prenom";

const Poster = ({ product }: { product: PersoProduct }) => (
  // eslint-disable-next-line @next/next/no-img-element -- image fixe déjà optimisée, le temps que la 3D arrive
  <img src={persoImage(product)} alt="" loading="lazy" className="size-full object-contain" />
);

// Une tuile : le nom et le prix en haut, l'objet vivant au milieu, son réglage et le lien en bas.
function Tile({
  product,
  hint,
  href,
  dark = false,
  className = "",
  children,
  control,
}: {
  product: PersoProduct;
  hint: string;
  href: string;
  dark?: boolean;
  className?: string;
  children: React.ReactNode;
  control?: React.ReactNode;
}) {
  return (
    <article className={`relative flex flex-col overflow-hidden rounded-tile transition-colors duration-900 ${dark ? "bg-[#0d100f] text-white" : "bg-panel"} ${className}`}>
      <div className="flex items-start justify-between gap-4 px-6 pt-6 sm:px-7 sm:pt-7">
        <div>
          <h3 className="titre text-[24px]">{product.name}</h3>
          <p className={`mt-1 text-[16px] transition-colors duration-900 ${dark ? "text-white/65" : "text-muted"}`}>{hint}</p>
        </div>
        {!PERSO_QUOTE && <span className="shrink-0 pt-0.5 font-medium tabular-nums">{fromPrice(product)}</span>}
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-6 sm:px-7 sm:pb-7">
        <div className="min-w-0 flex-1">{control}</div>
        <Link
          href={href}
          aria-label={`Personnaliser : ${product.name}`}
          className={`rond inline-flex shrink-0 items-center gap-1.5 rounded-full px-5 py-2.5 text-[16px] font-semibold transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${dark ? "bg-white text-[#121614] hover:bg-white/85" : "bg-bg text-fg hover:bg-fg hover:text-bg"}`}
        >
          Personnaliser <ArrowRight size={17} aria-hidden />
        </Link>
      </div>
    </article>
  );
}

function Lantern() {
  const product = persoById("photophore")!, { values } = useNamed(product);
  const [night, setNight] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // La première fois qu'on arrive dessus, la lumière s'éteint toute seule : c'est là que le prénom apparaît.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(t);
        if (!e.isIntersecting) return;
        t = setTimeout(() => {
          setNight(true);
          io.disconnect();
        }, 1300);
      },
      { threshold: 0.7 },
    );
    io.observe(el);
    return () => {
      clearTimeout(t);
      io.disconnect();
    };
  }, []);
  return (
    <div ref={box} className="lg:col-span-3">
      <Tile
        product={product}
        hint={night ? "Et voilà le prénom." : "Tout blanc le jour. Éteignez pour voir."}
        href={persoHref(product)}
        dark={night}
        className="h-[470px] sm:h-[600px]"
        control={
          <button
            type="button"
            role="switch"
            aria-checked={night}
            aria-label="Éteindre la lumière"
            onClick={() => setNight((n) => !n)}
            className={`relative inline-flex h-11 w-20 items-center rounded-full p-1 transition-colors duration-500 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${night ? "bg-white/20" : "bg-line-strong"}`}
          >
            <span className={`grid size-9 place-items-center rounded-full bg-white text-[#121614] shadow transition-transform duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${night ? "translate-x-9" : ""}`}>
              {night ? <Moon size={18} aria-hidden /> : <Sun size={18} aria-hidden />}
            </span>
          </button>
        }
      >
        <ObjectView product={product} values={values} label="Photophore blanc : le prénom apparaît quand la lumière s'éteint" idle night={night} className="!absolute inset-0" poster={<Poster product={product} />} />
      </Tile>
    </div>
  );
}

function Voice() {
  const product = persoById("voix")!, { values } = useNamed(product);
  const [code, setCode] = useState("");
  const v: PersoValues = { ...values, voix: code };
  return (
    <Tile product={product} hint="La forme de votre voix, en vrai." href={persoHref(product, code ? { voix: code } : undefined)} className="h-[560px] sm:h-[600px] lg:col-span-3">
      <ObjectView product={product} values={v} label="Vase dont la silhouette suit votre voix" idle className="!absolute inset-x-0 bottom-36 top-0 sm:bottom-32" poster={<Poster product={product} />} />
      <div className="absolute inset-x-5 bottom-2 sm:inset-x-6">
        <VoiceField value={code} onChange={setCode} color="#7c3aed" compact />
      </div>
    </Tile>
  );
}

function Chain() {
  const product = persoById("chaine")!, { values } = useNamed(product);
  return (
    <Tile product={product} hint="Attrapez-la et secouez." href={persoHref(product)} className="h-[400px] sm:h-[460px] lg:col-span-2">
      <ObjectView product={product} values={values} label="Chaîne articulée, un maillon par lettre" idle className="!absolute inset-0" poster={<Poster product={product} />} />
    </Tile>
  );
}

function Pot() {
  const product = persoById("pot")!, { values } = useNamed(product);
  const [torsion, setTorsion] = useState("45");
  return (
    <Tile
      product={product}
      hint="Tournez le motif."
      href={persoHref(product, torsion === "45" ? undefined : { torsion })}
      className="h-[400px] sm:h-[460px] lg:col-span-2"
      control={
        <input type="range" min={0} max={100} value={torsion} onChange={(e) => setTorsion(e.target.value)} aria-label="Torsion du motif" className="curseur block max-w-48" style={{ "--v": `${torsion}%` } as React.CSSProperties} />
      }
    >
      <ObjectView product={product} values={{ ...values, torsion }} label={product.name} className="!absolute inset-0" poster={<Poster product={product} />} />
    </Tile>
  );
}

function Crossed() {
  const product = persoById("prenoms-croises")!, { values } = useNamed(product);
  const [side, setSide] = useState<0 | 1 | null>(null);
  const names = [values.texte || product.preview.sample, product.preview.sample2!];
  return (
    <Tile
      product={product}
      hint="Un prénom de chaque côté."
      href={persoHref(product)}
      className="h-[400px] sm:h-[460px] lg:col-span-2"
      control={
        <button
          type="button"
          onClick={() => setSide((s) => (s === 1 ? 0 : 1))}
          className="rond max-w-full truncate rounded-full border border-line-strong px-4 py-2.5 text-[16px] font-medium transition hover:border-fg focus-visible:outline-3 focus-visible:outline-accent"
        >
          Voir {names[side === 1 ? 0 : 1]}
        </button>
      }
    >
      <ObjectView product={product} values={values} label={`Prénoms croisés : ${names.join(" d'un côté, ")} de l'autre`} idle={side === null && typeof window !== "undefined" && !calm()} side={side} className="!absolute inset-0" poster={<Poster product={product} />} />
    </Tile>
  );
}

// La phrase sous le titre : elle ne parle du prénom que s'il est vraiment sur les objets.
export function ToysIntro() {
  const prenom = usePrenom();
  return (
    <>
      Secouez la chaîne, éteignez la lumière, parlez au vase.{prenom && ` Ils portent déjà tous « ${prenom} ».`}
    </>
  );
}

// Les cinq objets vedettes, un par rayon. Ce ne sont pas des images : chacun répond à sa façon.
export default function Toys() {
  return (
    <div className="grid gap-4 sm:gap-5 lg:grid-cols-6">
      <Lantern />
      <Voice />
      <Chain />
      <Pot />
      <Crossed />
    </div>
  );
}
