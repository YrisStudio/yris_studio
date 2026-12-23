"use client";

import { Building2, UserRound } from "lucide-react";
import { setEspace } from "@/lib/espace";

import type { CompanyInfo } from "@/lib/site";

export type { CompanyInfo };
export type CompanyErrors = Partial<Record<"company" | "siret" | "vat", string>>;

// « Vous êtes : Particulier / Entreprise » : envoie le champ client=particulier|entreprise.
export function ClientChoice({ pro, onChange }: { pro: boolean; onChange: (pro: boolean) => void }) {
  const options = [
    { id: "particulier", label: "Particulier", Icon: UserRound },
    { id: "entreprise", label: "Entreprise", Icon: Building2 },
  ] as const;
  return (
    <div role="radiogroup" aria-label="Vous êtes" className="grid grid-cols-2 gap-2">
      {options.map(({ id, label, Icon }) => (
        <label
          key={id}
          className="rond flex cursor-pointer items-center gap-2.5 rounded-2xl border border-line-strong bg-panel-2 px-4 py-3 font-medium transition hover:border-fg has-[:checked]:border-fg has-[:checked]:ring-1 has-[:checked]:ring-fg has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
        >
          <input
            type="radio"
            name="client"
            value={id}
            checked={pro === (id === "entreprise")}
            onChange={() => {
              onChange(id === "entreprise");
              setEspace(id);
            }}
            className="sr-only"
          />
          <Icon size={20} strokeWidth={1.8} className="shrink-0 text-muted" aria-hidden />
          {label}
        </label>
      ))}
    </div>
  );
}

// Raison sociale (obligatoire), SIRET et TVA (facultatifs) : ils figurent sur le devis et la facture.
export function CompanyFields({
  initial,
  errors = {},
  field,
  label,
}: {
  initial?: CompanyInfo | null;
  errors?: CompanyErrors;
  field: string;
  label: string;
}) {
  const optional = <span className="font-normal text-muted">(facultatif)</span>;
  const err = (k: keyof CompanyErrors) =>
    errors[k] ? (
      <p id={`${k}-err`} className="mt-1.5 text-[15px] text-red-700">
        {errors[k]}
      </p>
    ) : null;
  const a11y = (k: keyof CompanyErrors) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-err` : undefined });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="company" className={label}>Entreprise</label>
        <input id="company" name="company" defaultValue={initial?.company} autoComplete="organization" maxLength={120} placeholder="Raison sociale" className={field} {...a11y("company")} />
        {err("company")}
      </div>
      {/* Pas de n° de TVA du client : Yris est en franchise de TVA (art. 293 B du CGI), il ne figure pas sur ses factures. */}
      <div className="sm:col-span-2">
        <label htmlFor="siret" className={label}>SIRET {optional}</label>
        <input id="siret" name="siret" defaultValue={initial?.siret} inputMode="numeric" maxLength={20} placeholder="14 chiffres" className={field} {...a11y("siret")} />
        {err("siret")}
      </div>
    </div>
  );
}

