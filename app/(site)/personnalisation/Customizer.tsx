"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Ruler } from "lucide-react";
import { PrimaryLink } from "@/components/ui";
import type { Model } from "./NamePreview";

// three.js reste hors du premier chargement de la page.
const NamePreview = dynamic(() => import("./NamePreview"), { ssr: false });

const MAX = 14;
// Caractères présents dans la police 3D (lettres accentuées comprises).
const allowed = /[^ !&'\-.0-9?A-Za-zÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸàâäçéèêëîïôöùûüÿæœÆŒñÑ]/g;

const models: { id: Model; name: string; text: string }[] = [
  { id: "porte-cles", name: "Porte-clés", text: "Plaquette avec trou pour l'anneau, lettres en relief." },
  { id: "plaque", name: "Plaque de bureau", text: "Lettres debout sur un socle, pour un bureau ou une étagère." },
];

const colors = [
  { name: "Noir", hex: "#1c1c1c" },
  { name: "Blanc", hex: "#f2f2ee" },
  { name: "Gris", hex: "#8a8a86" },
  { name: "Rouge", hex: "#d62828" },
  { name: "Orange", hex: "#f77f00" },
  { name: "Jaune", hex: "#f4c430" },
  { name: "Vert", hex: "#22a04b" },
  { name: "Bleu", hex: "#2563eb" },
  { name: "Violet", hex: "#7c3aed" },
  { name: "Rose", hex: "#ec4899" },
];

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

export default function Customizer() {
  const [text, setText] = useState("");
  const [model, setModel] = useState<Model>("porte-cles");
  const [base, setBase] = useState("Noir");
  const [letters, setLetters] = useState("Blanc");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  const hex = (name: string) => colors.find((c) => c.name === name)?.hex ?? "#8a8a86";
  const name = text.trim();
  const modelName = models.find((m) => m.id === model)!.name.toLowerCase();
  const summary = `Personnalisation : ${modelName} au prénom « ${name} », ${model === "plaque" ? "socle" : "fond"} ${base.toLowerCase()}, lettres ${letters.toLowerCase()}${size ? `, environ ${size.w} × ${size.h} mm` : ""}.`;
  const href = `/demande?type=sur-mesure&perso=${encodeURIComponent(summary)}`;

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
          onChange={(e) => setText(e.target.value.replace(allowed, "").slice(0, MAX))}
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
                <input type="radio" name="model" value={m.id} checked={model === m.id} onChange={() => setModel(m.id)} className="peer sr-only" />
                <span className="block h-full rounded-xl border border-line bg-panel-2 p-4 transition peer-checked:border-accent peer-focus-visible:border-accent-2 hover:border-fg/30">
                  <span className="block font-medium">{m.name}</span>
                  <span className="mt-1 block text-[13px] text-muted">{m.text}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-8 space-y-6">
          <Swatches legend={model === "plaque" ? "Socle" : "Fond"} value={base} onChange={setBase} />
          <Swatches legend="Lettres" value={letters} onChange={setLetters} />
        </div>

        <div className="mt-9 flex flex-wrap items-center gap-4">
          {name ? (
            <PrimaryLink href={href}>Envoyer ma demande</PrimaryLink>
          ) : (
            <span className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-fg/10 px-5 py-2.5 text-sm font-medium text-muted" aria-disabled>
              Écrivez un prénom pour envoyer
            </span>
          )}
          <p className="text-sm text-muted">Devis gratuit, réponse sous 48 h.</p>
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
