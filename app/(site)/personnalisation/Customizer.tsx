"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Ruler, ShoppingBag } from "lucide-react";
import { addToCart } from "@/lib/cart";
import {
  checkValues,
  colorHex,
  defaultValues,
  persoById,
  persoColors,
  persoPrice,
  persoSummary,
  PERSO_STRIP,
  type PersoOption,
  type PersoValues,
} from "@/lib/perso";
import { formatPrice } from "@/lib/site";

// three.js reste hors du premier chargement de la page.
const NamePreview = dynamic(() => import("./NamePreview"), { ssr: false });

const legendCls = "mb-2.5 font-mono text-[11px] uppercase tracking-wider text-muted";

// Un champ du configurateur, selon le type d'option décrit dans lib/perso.ts.
function Field({ o, value, onChange, big }: { o: PersoOption; value: string; onChange: (v: string) => void; big: boolean }) {
  if (o.kind === "text") {
    const id = `perso-${o.id}`;
    return (
      <div>
        <label htmlFor={id} className="font-mono text-[11px] uppercase tracking-wider text-muted">
          {o.label}
          {o.optional && <span className="normal-case tracking-normal"> (facultatif)</span>}
        </label>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(PERSO_STRIP, "").slice(0, o.max))}
          placeholder={o.placeholder}
          maxLength={o.max}
          className={`mt-2.5 w-full rounded-xl border border-line-strong bg-panel-2 px-4 outline-none transition placeholder:text-fg/25 focus:border-accent ${
            big ? "py-3.5 text-2xl font-medium tracking-tight" : "py-3 text-[15px]"
          }`}
        />
        <p className="mt-2 font-mono text-[11px] text-muted">
          {value.length}/{o.max} caractères · {o.hint ?? "lettres, chiffres et accents"}
        </p>
      </div>
    );
  }
  if (o.kind === "color") {
    return (
      <fieldset>
        <legend className={legendCls}>
          {o.label} · <span className="text-fg">{value}</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {persoColors.map((c) => (
            <label key={c.name} className="cursor-pointer" title={c.name}>
              <input type="radio" name={o.id} value={c.name} checked={value === c.name} onChange={() => onChange(c.name)} className="peer sr-only" />
              <span
                className="block size-8 rounded-full border border-fg/20 ring-offset-2 ring-offset-panel transition peer-checked:ring-2 peer-checked:ring-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent-2"
                style={{ background: c.hex }}
              />
              <span className="sr-only">{c.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <fieldset>
      <legend className={legendCls}>{o.label}</legend>
      <div className={`grid gap-2 ${o.choices.some((c) => c.hint) ? "sm:grid-cols-2" : "grid-cols-3"}`}>
        {o.choices.map((c) => (
          <label key={c.id} className="cursor-pointer">
            <input type="radio" name={o.id} value={c.id} checked={value === c.id} onChange={() => onChange(c.id)} className="peer sr-only" />
            <span className="block h-full rounded-xl border border-line bg-panel-2 p-3.5 transition peer-checked:border-accent peer-focus-visible:border-accent-2 hover:border-fg/30">
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{c.label}</span>
                {c.extraCents ? <span className="font-mono text-sm text-accent-2">+{formatPrice(c.extraCents)}</span> : null}
              </span>
              {c.hint && <span className="mt-1 block text-[13px] text-muted">{c.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// `name` / `onName` : l'atelier de l'accueil garde le prénom quand on passe d'un objet à l'autre.
export default function Customizer({ productId, name = "", onName }: { productId: string; name?: string; onName?: (name: string) => void }) {
  const product = persoById(productId)!;
  const firstOption = product.options.find((o) => o.kind === "text");
  const firstText = firstOption?.id;
  const [values, setValues] = useState<PersoValues>(() => {
    const v = defaultValues(product);
    if (firstOption?.kind === "text") v[firstOption.id] = name.slice(0, firstOption.max);
    return v;
  });
  // L'aperçu 3D (three.js) ne se charge qu'à l'approche de l'écran.
  const previewBox = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = previewBox.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [added, setAdded] = useState(false);

  const set = (id: string, v: string) => {
    setValues((prev) => ({ ...prev, [id]: v }));
    setAdded(false);
    if (id === firstText) onName?.(v);
  };
  const ready = checkValues(product, values);
  const price = persoPrice(product, values);
  const quoteHref = `/demande?type=sur-mesure&perso=${encodeURIComponent(
    `Personnalisation : ${product.short.toLowerCase()} ${persoSummary(product, values)}${size ? `, environ ${size.w} × ${size.h} mm` : ""}. Ce que je voudrais en plus : `,
  )}`;
  const pv = product.preview;
  const read = (id?: string) => (id ? (values[id] ?? "").trim() : "");

  function add() {
    if (!ready) return;
    addToCart(product.slug, "", 1, ready);
    setAdded(true);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr] lg:gap-8">
      {/* Gauche : les choix, générés depuis la description du produit */}
      <div className="rounded-2xl border border-line-strong bg-panel p-6 sm:p-8">
        <div className="space-y-8">
          {product.options.map((o) => (
            <Field key={o.id} o={o} value={values[o.id] ?? ""} onChange={(v) => set(o.id, v)} big={o.id === firstText} />
          ))}
        </div>

        <div className="mt-9 space-y-4">
          {added ? (
            <div role="status" className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 text-[15px] font-medium text-accent-2">
                <Check size={18} aria-hidden /> Ajouté au panier
              </span>
              <Link
                href="/panier"
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-b from-accent-2 to-accent px-5 py-2.5 text-sm font-medium text-on-accent hover:brightness-110"
              >
                Voir le panier
              </Link>
              <button
                type="button"
                onClick={() => {
                  if (firstText) set(firstText, "");
                }}
                className="text-sm text-muted hover:text-fg"
              >
                En créer un autre
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={add}
              disabled={!ready}
              className="shine inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-accent-2 to-accent px-5 py-3 text-[15px] font-medium text-on-accent shadow-[0_8px_30px_-8px_rgb(74_222_128/0.7),inset_0_1px_0_rgb(255_255_255/0.25)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-fg/10 disabled:to-fg/10 disabled:text-muted disabled:shadow-none sm:w-auto"
            >
              <ShoppingBag size={17} aria-hidden />
              {ready ? `Ajouter au panier · ${formatPrice(price)}` : "Remplissez le texte pour commencer"}
            </button>
          )}
          <p className="text-sm text-muted">
            Imprimé à la commande, expédié sous quelques jours. Une autre forme, un logo, plusieurs exemplaires différents ?{" "}
            <Link href={quoteHref} className="text-accent-2 underline-offset-4 hover:underline">
              Demandez un devis gratuit
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Droite : l'aperçu en direct */}
      <div ref={previewBox} data-preview className="grid-bg relative order-first aspect-[4/3] overflow-hidden rounded-2xl border border-line-strong bg-panel sm:aspect-[16/10] lg:sticky lg:top-24 lg:order-none lg:aspect-auto lg:h-[min(600px,calc(100vh-8rem))] lg:self-start">
        <div className="pointer-events-none absolute inset-x-0 top-1/3 mx-auto h-56 max-w-sm rounded-full bg-accent/10 blur-[90px]" />
        {pv ? (
          near && (
            <NamePreview
              input={{
                model: pv.model,
                text: read(pv.text) || pv.sample,
                text2: read(pv.text2) || pv.sample2 || "",
                note: read(pv.note),
                shape: pv.fixedShape ?? read(pv.shape),
                size: read(pv.size),
              }}
              label={`Aperçu 3D : ${product.name} « ${read(pv.text) || pv.sample} »`}
              baseColor={colorHex(values[pv.base])}
              textColor={colorHex(values[pv.letters])}
              onSize={setSize}
            />
          )
        ) : (
          <p className="absolute inset-0 grid place-items-center px-8 text-center text-sm text-muted">{product.text}</p>
        )}
        {pv && (
          <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2 font-mono text-[11px]">
            <span className="rounded-md border border-line bg-panel-2/80 px-2.5 py-1 text-muted backdrop-blur">Aperçu en direct</span>
            {size && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel-2/80 px-2.5 py-1 text-fg/80 backdrop-blur">
                <Ruler size={12} aria-hidden /> ≈ {size.w} × {size.h} mm
              </span>
            )}
          </div>
        )}
        {pv && <p className="pointer-events-none absolute bottom-4 left-4 hidden font-mono sm:block text-[11px] text-muted">Glissez pour le faire tourner</p>}
      </div>
    </div>
  );
}
