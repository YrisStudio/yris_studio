"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, LoaderCircle } from "lucide-react";
import { createFromRegular, deleteRegular, pauseRegular, saveRegular, type RegularState } from "./actions";
import { useAction } from "../../useAction";
import type { RegularOrder } from "@/lib/clients";
import { formatPrice } from "@/lib/site";

const field = "min-h-11 w-full rounded-lg border border-line bg-bg/60 px-3 text-base text-fg outline-none transition focus:border-accent sm:text-[14px]";
const label = "mb-1 block text-[13px] text-muted";
const quiet = "min-h-10 rounded-lg border border-line px-3 text-[13px] text-fg/85 transition hover:border-line-strong hover:text-fg disabled:opacity-60";
const rhythm = (months: number) => (months === 1 ? "tous les mois" : months === 12 ? "tous les ans" : `tous les ${months} mois`);
const day = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// La même commande qui revient : on la crée d'un clic quand c'est le moment. Le client ne voit pas cette liste.
export default function RegularOrders({ who, list, today }: { who: { email: string; name: string | null; company: string | null }; list: RegularOrder[]; today: string }) {
  const [pending, start] = useAction();
  const [result, setResult] = useState<RegularState | null>(null);
  const [open, setOpen] = useState(false);

  const run = (fn: () => Promise<RegularState>, after?: () => void) => {
    setResult(null);
    start(async () => {
      const res = await fn().catch(() => ({ ok: false, message: "La connexion a coupé. Recharge la page avant de réessayer." }));
      setResult(res);
      if (res.ok) after?.();
    });
  };

  return (
    <div className="space-y-3">
      {list.length > 0 && (
        <ul className="divide-y divide-line">
          {list.map((r) => {
            const due = r.active && r.next_on <= today;
            return (
              <li key={r.id} className="py-3 first:pt-0">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words text-[14.5px] font-medium">{r.title}</span>
                  <span className="shrink-0 font-mono text-[14px]">{formatPrice(r.lines.reduce((n, l) => n + l.qty * l.unit_cents, 0))}</span>
                </p>
                <p className="mt-0.5 text-[13px] text-muted">
                  {r.lines.map((l) => `${l.qty} × ${formatPrice(l.unit_cents)}`).join(", ")} · {rhythm(r.every_months)}
                </p>
                {r.notes && <p className="mt-0.5 whitespace-pre-line text-[13px] text-muted">{r.notes}</p>}
                <p className={`mt-0.5 text-[13px] ${due ? "text-amber-300" : "text-muted"}`}>{!r.active ? "En pause" : due ? "C'est le moment de la créer" : `Prochaine : ${day(r.next_on)}`}</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {r.active && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => createFromRegular(r.id, r.next_on))}
                      className={due ? "min-h-10 rounded-lg bg-accent px-3.5 text-[13px] font-medium text-on-accent transition hover:brightness-110 disabled:opacity-60" : quiet}
                    >
                      {due ? "Créer la commande" : "Créer la prochaine en avance"}
                    </button>
                  )}
                  <button type="button" disabled={pending} onClick={() => run(() => pauseRegular(r.id, !r.active))} className={quiet}>
                    {r.active ? "Mettre en pause" : "Reprendre"}
                  </button>
                  <button type="button" disabled={pending} onClick={() => confirm(`Supprimer « ${r.title} » ?`) && run(() => deleteRegular(r.id))} className={quiet}>
                    Supprimer
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.length === 0 && !open && <p className="text-[13px] text-muted">Aucune. Utile si cette personne recommande souvent la même chose.</p>}

      <p role="status" className={`text-[13px] empty:hidden ${result?.ok ? "text-accent" : "text-red-300"}`}>
        {result?.message}
        {result?.orderId && (
          <>
            {" "}
            <Link href={`/admin/commandes/${result.orderId}`} className="underline underline-offset-2">
              Ouvrir la commande
            </Link>
          </>
        )}
      </p>

      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={`${quiet} inline-flex items-center gap-1.5`}>
        Ajouter une commande régulière
        <ChevronDown size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            run(
              () => saveRegular(who, data),
              () => setOpen(false),
            );
          }}
          className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-bg/40 p-3.5"
        >
          <div className="col-span-2">
            <label htmlFor="r-title" className={label}>
              Quoi ?
            </label>
            <input id="r-title" name="title" required maxLength={200} placeholder="Clips noirs" className={field} />
          </div>
          <div>
            <label htmlFor="r-qty" className={label}>
              Combien de pièces ?
            </label>
            <input id="r-qty" name="qty" required inputMode="numeric" defaultValue="1" className={field} />
          </div>
          <div>
            <label htmlFor="r-unit" className={label}>
              Prix d&apos;une pièce (€)
            </label>
            <input id="r-unit" name="unit" required inputMode="decimal" placeholder="0,50" className={field} />
          </div>
          <div>
            <label htmlFor="r-every" className={label}>
              Tous les combien ?
            </label>
            <select id="r-every" name="every_months" defaultValue="1" className={field}>
              {[1, 2, 3, 4, 6, 12].map((n) => (
                <option key={n} value={n}>
                  {rhythm(n)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="r-next" className={label}>
              La prochaine, quand ?
            </label>
            <input id="r-next" name="next_on" type="date" required defaultValue={today} className={field} />
          </div>
          <div className="col-span-2">
            <label htmlFor="r-notes" className={label}>
              Note (si tu veux)
            </label>
            <input id="r-notes" name="notes" maxLength={2000} placeholder="Couleur, livraison…" className={field} />
          </div>
          <button type="submit" disabled={pending} className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[14px] font-medium text-on-accent hover:brightness-110 disabled:opacity-60">
            {pending && <LoaderCircle size={15} className="animate-spin" aria-hidden />}
            Enregistrer
          </button>
        </form>
      )}
    </div>
  );
}
