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
          className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-panel-2 px-4 py-3 text-[15px] transition hover:border-fg/30 has-[:checked]:border-accent has-[:checked]:bg-accent/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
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
          <Icon size={18} className="shrink-0 text-accent-2" aria-hidden />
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
  const optional = <span className="normal-case tracking-normal">(facultatif)</span>;
  const err = (k: keyof CompanyErrors) =>
    errors[k] ? (
      <p id={`${k}-err`} className="mt-1.5 text-sm text-red-500">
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
      <div>
        <label htmlFor="siret" className={label}>SIRET {optional}</label>
        <input id="siret" name="siret" defaultValue={initial?.siret} inputMode="numeric" maxLength={20} placeholder="14 chiffres" className={field} {...a11y("siret")} />
        {err("siret")}
      </div>
      <div>
        <label htmlFor="vat" className={label}>N° de TVA {optional}</label>
        <input id="vat" name="vat" defaultValue={initial?.vat} maxLength={20} placeholder="FR…" className={field} {...a11y("vat")} />
        {err("vat")}
      </div>
    </div>
  );
}

