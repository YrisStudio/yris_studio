"use client";

import { useState } from "react";
import { useAction } from "@/app/admin/useAction";
import Link from "next/link";
import { ExternalLink, PackageCheck, Tag } from "lucide-react";
import MailDialog from "../MailDialog";
import { markShipped, shipOrder } from "../extra-actions";
import { carriers, carrierTrackingUrl } from "@/lib/shipping";

const field = "h-12 w-full rounded-xl border border-line-strong bg-bg/60 px-3.5 text-[16px] text-fg outline-none focus:border-accent";

// L'envoi, dans l'ordre : l'adresse, la poste, puis le numéro. L'email part seulement après la confirmation.
export default function ShipForm({ id, carrier, tracking, abroad, to, first }: { id: string; carrier: string | null; tracking: string | null; abroad: boolean; to: string | null; first: string }) {
  const [who, setWho] = useState(carrier ?? "Lettre suivie");
  const [code, setCode] = useState(tracking ?? "");
  const [ask, setAsk] = useState<"mail" | "none" | null>(null);
  const [pending, start] = useAction();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const clean = code.replace(/\s+/g, "").toUpperCase();

  function run(kind: "mail" | "none") {
    start(async () => {
      const fd = new FormData();
      fd.set("carrier", who);
      fd.set("tracking", clean);
      const res = kind === "mail" ? await shipOrder(id, { status: "idle" }, fd) : await markShipped(id);
      setMessage({ ok: res.status !== "error", text: res.message ?? "" });
      setAsk(null);
    });
  }

  return (
    <ol className="space-y-5 text-[15px]">
      <li>
        <p className="font-medium">1. Emballe et colle l&apos;adresse</p>
        <Link href={`/imprimer/etiquette/${id}`} target="_blank" className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3.5 text-[14px] transition hover:bg-fg/5">
          <Tag size={15} aria-hidden /> Imprimer l&apos;adresse
        </Link>
        <p className="mt-1.5 text-[13px] text-muted">Ce n&apos;est pas un timbre : il faut quand même payer l&apos;envoi.</p>
      </li>
      <li>
        <p className="font-medium">2. Poste le colis</p>
        <p className="mt-1 text-[13.5px] text-muted">Garde le numéro de suivi : c&apos;est le code de l&apos;autocollant ou du reçu de La Poste.</p>
        {abroad && (
          <p className="mt-2 rounded-xl bg-amber-400/10 px-3.5 py-2.5 text-[13.5px] text-amber-300">
            L&apos;adresse a l&apos;air d&apos;être hors de France : écris le pays à la main sur le colis, et demande le papier de douane au guichet.
          </p>
        )}
      </li>
      <li>
        <p className="font-medium">3. Tape le numéro ici</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-[170px_1fr]">
          <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Avec qui tu l'envoies" className={field}>
            {carriers.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Numéro de suivi" aria-label="Numéro de suivi" autoComplete="off" className={`${field} font-mono`} />
        </div>
        <button
          type="button"
          disabled={pending || clean.length < 6}
          onClick={() => setAsk("mail")}
          className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 font-medium text-on-accent transition hover:brightness-110 disabled:opacity-50"
        >
          <PackageCheck size={17} aria-hidden /> C&apos;est posté, prévenir le client
        </button>
        {!tracking && (
          <button type="button" disabled={pending} onClick={() => setAsk("none")} className="mt-2 min-h-11 w-full text-[13.5px] text-muted underline underline-offset-4 hover:text-fg">
            Pas de numéro, ou donné en main propre
          </button>
        )}
        {message && (
          <p role="status" className={`mt-2 text-[14px] ${message.ok ? "text-accent" : "text-red-300"}`}>
            {message.text}
          </p>
        )}
      </li>
      {ask && (
        <MailDialog
          title={ask === "mail" ? "Le colis est bien posté ?" : "Noter comme envoyé, sans numéro ?"}
          mail={ask === "mail" ? { title: "Votre colis est parti", message: "votre colis est parti ! Vous pouvez suivre son trajet avec le numéro ci-dessous." } : null}
          to={to}
          first={first}
          extra={`${who} : ${clean}${carrierTrackingUrl(who, clean) ? " (avec le lien de suivi)" : ""}`}
          confirmLabel={ask === "mail" ? "Oui, c'est posté" : "Oui, c'est noté"}
          forced
          pending={pending}
          onConfirm={() => run(ask)}
          onClose={() => setAsk(null)}
        />
      )}
    </ol>
  );
}

export function TrackingLine({ carrier, tracking, shippedAt }: { carrier: string | null; tracking: string | null; shippedAt: string | null }) {
  if (!tracking && !shippedAt) return null;
  const url = carrier && tracking ? carrierTrackingUrl(carrier, tracking) : null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
      {shippedAt && <span>Parti le {new Date(shippedAt).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</span>}
      {tracking && (
        <span className="text-muted">
          · {carrier} <span className="font-mono text-fg">{tracking}</span>
        </span>
      )}
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
          Voir où il est <ExternalLink size={13} aria-hidden />
        </a>
      )}
    </p>
  );
}
