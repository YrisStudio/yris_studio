"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Check, Ruler, ShoppingBag } from "lucide-react";
import { addToCart } from "@/lib/cart";
import { PERSO_MAX as MAX, PERSO_STRIP, persoColor, persoColors as colors, persoModels as models, type PersoModel as Model } from "@/lib/perso";
import { formatPrice } from "@/lib/site";

// three.js reste hors du premier chargement de la page.
const NamePreview = dynamic(() => import("./NamePreview"), { ssr: false });

function Swatches({ legend, value, onChange }: { legend: string; value: string; onChange: (name: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2.5 font-mono text-[11px] uppercase tracking-wider text-muted">
        {legend} · <span className="text-fg">{value}</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <label key={c.name} className="cursor-pointer" title={c.name}>
            <input
              type="radio"
              name={legend}
              value={c.name}
              checked={value === c.name}
              onChange={() => onChange(c.name)}
              className="peer sr-only"
            />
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

export default function Customizer({ initialModel = "porte-cles" }: { initialModel?: Model }) {
  const [text, setText] = useState("");
  const [model, setModel] = useState<Model>(initialModel);
  const [base, setBase] = useState("Noir");
  const [letters, setLetters] = useState("Blanc");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [added, setAdded] = useState(false);

  const hex = (name: string) => colors.find((c) => c.name === name)?.hex ?? "#8a8a86";
  const name = text.trim();
  const current = models.find((m) => m.id === model)!;
  const summary = `Personnalisation : ${current.short.toLowerCase()} au prénom « ${name} », ${model === "plaque" ? "socle" : "fond"} ${base.toLowerCase()}, lettres ${letters.toLowerCase()}${size ? `, environ ${size.w} × ${size.h} mm` : ""}. Ce que je voudrais en plus : `;
  const quoteHref = `/demande?type=sur-mesure&perso=${encodeURIComponent(summary)}`;

  function add() {
    addToCart(current.slug, persoColor(base, letters), 1, name);
    setAdded(true);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr] lg:gap-8">
      {/* Gauche : les infos et les choix */}
      <div className="rounded-2xl border border-line-strong bg-panel p-6 sm:p-8">
        <label htmlFor="perso-name" className="font-mono text-[11px] uppercase tracking-wider text-muted">
          Votre prénom
        </label>
        <input
          id="perso-name"
          value={text}
          onChange={(e) => {
            setText(e.target.value.replace(PERSO_STRIP, "").slice(0, MAX));
            setAdded(false);
          }}
          placeholder="Ex. Léa"
          autoComplete="given-name"
          maxLength={MAX}
          className="mt-2.5 w-full rounded-xl border border-line-strong bg-panel-2 px-4 py-3.5 text-2xl font-medium tracking-tight outline-none transition placeholder:text-fg/25 focus:border-accent"
        />
        <p className="mt-2 font-mono text-[11px] text-muted">
          {text.length}/{MAX} caractères · lettres, chiffres et accents
        </p>

        <fieldset className="mt-8">
          <legend className="mb-2.5 font-mono text-[11px] uppercase tracking-wider text-muted">Modèle</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {models.map((m) => (
              <label key={m.id} className="cursor-pointer">
                <input type="radio" name="model" value={m.id} checked={model === m.id} onChange={() => {
                    setModel(m.id);
                    setAdded(false);
                  }} className="peer sr-only" />
                <span className="block h-full rounded-xl border border-line bg-panel-2 p-4 transition peer-checked:border-accent peer-focus-visible:border-accent-2 hover:border-fg/30">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-medium">{m.short}</span>
                    <span className="font-mono text-sm text-accent-2">{formatPrice(m.priceCents)}</span>
                  </span>
                  <span className="mt-1 block text-[13px] text-muted">{m.text}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-8 space-y-6">
          <Swatches legend={model === "plaque" ? "Socle" : "Fond"} value={base} onChange={(c) => { setBase(c); setAdded(false); }} />
          <Swatches legend="Lettres" value={letters} onChange={(c) => { setLetters(c); setAdded(false); }} />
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
              <button type="button" onClick={() => setText("")} className="text-sm text-muted hover:text-fg">
                Un autre prénom
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={add}
              disabled={!name}
              className="shine inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-accent-2 to-accent px-5 py-3 text-[15px] font-medium text-on-accent shadow-[0_8px_30px_-8px_rgb(74_222_128/0.7),inset_0_1px_0_rgb(255_255_255/0.25)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:from-fg/10 disabled:to-fg/10 disabled:text-muted disabled:shadow-none sm:w-auto"
            >
              <ShoppingBag size={17} aria-hidden />
              {name ? `Ajouter au panier · ${formatPrice(current.priceCents)}` : "Écrivez un prénom pour commencer"}
            </button>
          )}
          <p className="text-sm text-muted">
            Imprimé à la commande, expédié sous quelques jours. Une autre forme, un logo, plusieurs prénoms ?{" "}
            {name ? (
              <Link href={quoteHref} className="text-accent-2 underline-offset-4 hover:underline">
                Demandez un devis gratuit
              </Link>
            ) : (
              <Link href="/demande?type=sur-mesure" className="text-accent-2 underline-offset-4 hover:underline">
                Demandez un devis gratuit
              </Link>
            )}
            .
          </p>
        </div>
      </div>

      {/* Droite : le modèle 3D en direct */}
      <div className="grid-bg relative order-first aspect-[4/3] overflow-hidden rounded-2xl border border-line-strong bg-panel sm:aspect-[16/10] lg:order-none lg:aspect-auto lg:min-h-[560px]">
        <div className="pointer-events-none absolute inset-x-0 top-1/3 mx-auto h-56 max-w-sm rounded-full bg-accent/10 blur-[90px]" />
        <NamePreview text={text} model={model} baseColor={hex(base)} textColor={hex(letters)} onSize={setSize} />
        <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2 font-mono text-[11px]">
          <span className="rounded-md border border-line bg-panel-2/80 px-2.5 py-1 text-muted backdrop-blur">Aperçu en direct</span>
          {size && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel-2/80 px-2.5 py-1 text-fg/80 backdrop-blur">
              <Ruler size={12} aria-hidden /> ≈ {size.w} × {size.h} mm
            </span>
          )}
        </div>
        <p className="pointer-events-none absolute bottom-4 left-4 font-mono text-[11px] text-muted">Glissez pour le faire tourner</p>
      </div>
    </div>
  );
}
