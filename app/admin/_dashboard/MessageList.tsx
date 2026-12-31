"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, ChevronDown, Paperclip } from "lucide-react";
import ModelButton from "../ModelButton";
import { setThreadStatus } from "../boite/actions";
import type { InboxStatus } from "@/lib/inbox";
import type { PersoValues } from "@/lib/perso";

export type MailRow = {
  id: string; // dernier message : un nouveau mail dans la même conversation revient dans la liste
  key: string;
  status: InboxStatus;
  answered: boolean;
  at: string;
  when: string;
  who: string;
  subject: string;
  preview: string;
  tag: { label: string; pill: string };
  files: number;
  orderId: string | null;
  models: { slug: string; name: string; values: PersoValues }[];
};

const MAX = 30;
const quiet = "inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] text-fg/85 transition hover:border-line-strong hover:text-fg";

// Colonne de droite de l'accueil : on lit, on range. « Ranger » n'efface rien, et se défait d'un clic au même endroit.
export default function MessageList({ toSort, answered, missed, enabled }: { toSort: MailRow[]; answered: MailRow[]; missed: number; enabled: boolean }) {
  const [gone, setGone] = useState<string[]>([]); // rangés depuis l'ouverture de la page
  const [back, setBack] = useState<MailRow[]>([]); // rangés puis remis
  const [undo, setUndo] = useState<MailRow | null>(null); // le dernier rangé : sa ligne propose « Annuler »
  const [error, setError] = useState("");

  // La ligne change tout de suite ; si la base refuse, on remet comme avant et on le dit.
  const place = (m: MailRow, away: boolean) => {
    setGone((g) => (away ? [...g, m.id] : g.filter((id) => id !== m.id)));
    setBack((b) => (away ? b.filter((x) => x.id !== m.id) : [...b, m]));
    setUndo(away ? m : null);
  };
  const move = async (m: MailRow, away: boolean) => {
    place(m, away);
    setError("");
    const res = await setThreadStatus(m.key, away ? "traité" : m.status).catch(() => null);
    if (res?.status === "success") return;
    place(m, !away);
    setError("Ça n'a pas marché. Vérifie ta connexion et réessaie.");
  };

  const shown = (list: MailRow[], isAnswered: boolean) =>
    [...list, ...[...back, ...(undo ? [undo] : [])].filter((m) => m.answered === isAnswered && !list.some((x) => x.id === m.id))]
      .filter((m) => m.id === undo?.id || !gone.includes(m.id))
      .sort((a, b) => b.at.localeCompare(a.at));
  const count = (list: MailRow[]) => list.filter((m) => m.id !== undo?.id).length;
  const left = shown(toSort, false);
  const waiting = shown(answered, true);

  const rows = (list: MailRow[]) => (
    <ul className="divide-y divide-line">
      {list.map((m) =>
        m.id === undo?.id ? (
          <li key={m.id} role="status" className="flex items-center gap-2 bg-fg/[0.03] py-1 pl-4 pr-2 text-[13px] text-muted">
            <Check size={15} className="shrink-0 text-accent" aria-hidden />
            <span className="min-w-0 flex-1 truncate">Rangé : {m.subject}</span>
            <button type="button" onClick={() => move(m, false)} className="min-h-10 shrink-0 rounded-lg px-3 font-medium text-accent hover:bg-fg/[0.05]">
              Annuler
            </button>
          </li>
        ) : (
          <li key={m.id} className="px-4 pb-3 pt-3.5">
            <Link href={`/admin/boite?${new URLSearchParams({ c: m.key, de: "accueil" })}`} className="group block">
              <span className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium group-hover:text-accent">{m.who}</span>
                <span className="shrink-0 font-mono text-[12px] text-muted">{m.when}</span>
              </span>
              <span className="mt-0.5 block truncate text-[13.5px] text-fg/90">{m.subject}</span>
              <span className="mt-0.5 line-clamp-2 break-words text-[13px] leading-snug text-muted">{m.preview || "Pas de texte : ouvre le mail pour le voir."}</span>
            </Link>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className={`rounded-md px-2 py-0.5 text-[12.5px] ${m.tag.pill}`}>{m.tag.label}</span>
              {m.files > 0 && (
                <span className="inline-flex items-center gap-1 text-[12.5px] text-muted">
                  <Paperclip size={13} aria-hidden /> {m.files} fichier{m.files > 1 ? "s" : ""}
                </span>
              )}
              <button type="button" onClick={() => move(m, true)} aria-label={`Ranger : ${m.subject}`} title="Le mail quitte l'accueil. Tu le retrouves dans « Mails rangés »." className={`${quiet} ml-auto`}>
                <Check size={15} aria-hidden /> Ranger
              </button>
            </div>
            {(m.orderId || m.models.length > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {m.models.map((x, i) => (
                  <ModelButton key={i} slug={x.slug} values={x.values} label={m.models.length > 1 ? `Modèle : ${x.name}` : undefined} />
                ))}
                {m.orderId && (
                  <Link href={`/admin/commandes/${m.orderId}`} className={quiet}>
                    Voir la commande
                  </Link>
                )}
              </div>
            )}
          </li>
        ),
      )}
    </ul>
  );

  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-tight">
          Messages <span className="font-mono text-[14px] font-normal text-muted">{count(left)}</span>
        </h2>
        <Link href="/admin/boite?v=tous" className="inline-flex min-h-9 items-center text-[13.5px] text-muted hover:text-fg">
          Tous les mails →
        </Link>
      </div>
      <p className="mb-2.5 text-[13px] text-muted">Les mails de contact@, sans les pubs.</p>

      {!enabled && <p className="mb-2.5 rounded-xl border border-amber-400/30 bg-amber-400/5 px-3.5 py-2.5 text-[13px] text-amber-200">Les nouveaux mails n&apos;arrivent pas ici : la clé Resend manque sur ce serveur. Regarde dans Gmail.</p>}
      {missed > 0 && (
        <p className="mb-2.5 rounded-xl border border-amber-400/30 bg-amber-400/5 px-3.5 py-2.5 text-[13px] text-amber-200">
          {missed > 1 ? `${missed} mails ne sont pas encore là` : "1 mail n'est pas encore là"} : recharge la page dans une minute, ou regarde dans Gmail.
        </p>
      )}
      {error && (
        <p role="alert" className="mb-2.5 rounded-xl border border-red-400/30 bg-red-400/5 px-3.5 py-2.5 text-[13px] text-red-300">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-line bg-panel">
        {left.length > 0 && rows(left.slice(0, MAX))}
        {count(left) === 0 && (
          <p className={`flex items-center gap-2.5 px-4 py-4 text-[14.5px] ${left.length ? "border-t border-line" : ""}`}>
            <CheckCircle2 size={18} className="shrink-0 text-accent" aria-hidden /> Tout est trié.
          </p>
        )}
        {left.length > MAX && (
          <Link href="/admin/boite" className="flex min-h-12 items-center justify-center border-t border-line text-[13.5px] text-muted hover:text-fg">
            Voir les {left.length - MAX} autres
          </Link>
        )}
        {waiting.length > 0 && (
          <details className="group/att border-t border-line">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-[13.5px] text-muted hover:text-fg [&::-webkit-details-marker]:hidden">
              Tu as répondu, on attend <span className="font-mono">{count(waiting)}</span>
              <ChevronDown size={16} className="ml-auto transition-transform group-open/att:rotate-180" aria-hidden />
            </summary>
            <div className="border-t border-line">{rows(waiting)}</div>
          </details>
        )}
      </div>
      <Link href="/admin/boite?v=traites" className="mt-1 inline-flex min-h-11 items-center text-[13.5px] text-muted hover:text-fg">
        Mails rangés →
      </Link>
    </>
  );
}
