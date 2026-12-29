"use client";

import { Check } from "lucide-react";
import { colorHex, PERSO_QUOTE, persoColors, typeText, type PersoOption, type PersoValues } from "@/lib/perso";
import { shortPrice } from "@/lib/site";
import VoiceField from "./VoiceField";

const title = "rond text-[17px] font-semibold";
// Coche lisible sur les teintes claires comme sur les foncées.
const pale = new Set(["Blanc", "Jaune", "Gris", "Orange"]);

// Un réglage du configurateur, selon le type décrit dans lib/perso.ts.
export default function Field({
  o,
  value,
  values,
  onChange,
  big,
  error,
  tint,
}: {
  o: PersoOption;
  value: string;
  values: PersoValues;
  onChange: (v: string) => void;
  big: boolean;
  error: boolean;
  tint: string;
}) {
  const id = `perso-${o.id}`;
  if (o.kind === "voice")
    return (
      <div>
        <VoiceField value={value} onChange={onChange} color={colorHex(values[tint])} />
        {error && <p className="mt-2 text-[15px] text-red-700">Enregistrez quelques mots, le vase prend leur forme.</p>}
      </div>
    );

  if (o.kind === "text") {
    const left = o.max - value.length; // lettres restantes, dites seulement quand on approche de la limite
    return (
      <div>
        <label htmlFor={id} className={title}>
          {o.label}
          {o.optional && <span className="font-normal text-muted"> (facultatif)</span>}
        </label>
        <div className="relative mt-2.5">
          <input
            id={id}
            data-texte={o.id}
            value={value}
            onChange={(e) => onChange(typeText(e.target.value, o.max))}
            placeholder={o.placeholder}
            maxLength={o.max}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            aria-invalid={error}
            aria-describedby={error || o.hint ? `${id}-aide` : undefined}
            className={`rond w-full rounded-2xl border border-line-strong bg-panel-2 pl-5 pr-24 outline-none transition placeholder:font-normal placeholder:text-muted/60 focus:border-fg focus:ring-3 focus:ring-fg/10 aria-[invalid=true]:border-red-600 ${
              big ? "h-16 text-[24px] font-semibold tracking-[-0.02em]" : "h-14 text-[18px] font-medium"
            }`}
          />
          <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 text-[14px] tabular-nums text-muted" aria-hidden>
            {left > 3 ? "" : left ? `encore ${left}` : "maximum"}
          </span>
        </div>
        {(error || o.hint) && (
          <p id={`${id}-aide`} className={`mt-2 text-[15px] ${error ? "text-red-700" : "text-muted"}`}>
            {error ? "À remplir pour continuer." : o.hint!.replace(/^./, (c) => c.toUpperCase())}
          </p>
        )}
      </div>
    );
  }

  if (o.kind === "color")
    return (
      <fieldset className="@container">
        <legend className={title}>
          {o.label} <span className="font-normal text-muted">{value.toLowerCase()}</span>
        </legend>
        <div className="mt-3 grid w-fit grid-cols-5 gap-x-4 gap-y-3 @min-[430px]:grid-cols-10 @min-[430px]:gap-x-1.5 @min-[470px]:gap-x-2">
          {persoColors.map((c) => (
            <label key={c.name} className="cursor-pointer" title={c.name}>
              <input type="radio" name={`${id}-couleur`} value={c.name} checked={value === c.name} onChange={() => onChange(c.name)} className="peer sr-only" />
              <span
                className="grid size-10 place-items-center rounded-full ring-1 ring-inset ring-black/15 outline-offset-3 transition hover:scale-108 peer-checked:outline-2 peer-checked:outline-fg peer-focus-visible:outline-3 peer-focus-visible:outline-accent"
                style={{ background: c.hex }}
              >
                {value === c.name && <Check size={18} strokeWidth={3} color={pale.has(c.name) ? "#121614" : "#ffffff"} aria-hidden />}
              </span>
              <span className="sr-only">{c.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );

  if (o.kind === "range")
    return (
      <div>
        <label htmlFor={id} className={title}>
          {o.label}
        </label>
        <input id={id} type="range" min={0} max={100} value={value} onChange={(e) => onChange(e.target.value)} className="curseur mt-1 block" style={{ "--v": `${value}%` } as React.CSSProperties} />
        <div className="-mt-1 flex justify-between text-[15px] text-muted" aria-hidden>
          <span>{o.ends[0]}</span>
          <span>{o.ends[1]}</span>
        </div>
      </div>
    );

  const cards = o.choices.some((c) => c.hint);
  return (
    <fieldset>
      <legend className={title}>{o.label}</legend>
      <div className={`mt-3 ${cards ? "grid gap-2.5 sm:grid-cols-2" : "flex flex-wrap gap-2.5"}`}>
        {o.choices.map((c) => (
          <label key={c.id} className="cursor-pointer">
            <input type="radio" name={id} value={c.id} checked={value === c.id} onChange={() => onChange(c.id)} className="peer sr-only" />
            <span
              className={`rond block border border-line-strong bg-panel-2 font-medium transition hover:border-fg peer-checked:border-fg peer-checked:ring-1 peer-checked:ring-fg peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${
                cards ? "h-full rounded-2xl px-4 py-3.5" : "rounded-full px-5 py-2.5"
              }`}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span>{c.label}</span>
                {!PERSO_QUOTE && c.extraCents ? <span className="text-[15px] font-normal text-muted">+{shortPrice(c.extraCents)}</span> : null}
              </span>
              {c.hint && <span className="mt-0.5 block text-[15px] font-normal leading-snug text-muted">{c.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
