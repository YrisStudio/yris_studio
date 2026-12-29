"use client";

import { useEffect, useRef, useState } from "react";
import { BellOff, LoaderCircle, Mail } from "lucide-react";

export type MailPreview = { title: string; message: string };

// Dernière question avant d'agir : ce qui va se passer, et l'email exact que le client recevra.
export default function MailDialog({
  title,
  facts = [],
  mail,
  to,
  first,
  price,
  extra,
  confirmLabel,
  tellByDefault = true,
  forced = false,
  danger = false,
  pending,
  onConfirm,
  onClose,
}: {
  title: string;
  facts?: string[];
  mail: MailPreview | null; // null : cette action n'envoie aucun email
  to: string | null;
  first: string;
  price?: string | null;
  extra?: string;
  confirmLabel: string;
  tellByDefault?: boolean;
  forced?: boolean; // l'email fait partie de l'action : pas de case à décocher
  danger?: boolean;
  pending: boolean;
  onConfirm: (tell: boolean) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tell, setTell] = useState(tellByDefault);
  const canMail = Boolean(mail && to);
  const sends = canMail && (forced || tell);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onClose();
      }}
      onClick={(e) => e.target === ref.current && !pending && onClose()}
      className="m-auto w-[min(460px,calc(100vw-24px))] rounded-2xl border border-line-strong bg-panel p-0 text-fg backdrop:bg-black/70"
    >
      <div className="space-y-4 p-5">
        <h2 className="text-[18px] font-semibold leading-snug">{title}</h2>
        {facts.length > 0 && (
          <ul className="space-y-1 text-[14px] text-fg/80">
            {facts.map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
        )}

        {canMail && !forced && (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3.5 py-3 text-[15px]">
            <input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} className="size-5 accent-[var(--color-accent)]" />
            Prévenir le client par email
          </label>
        )}

        {sends && mail ? (
          <div className="rounded-xl border border-line bg-bg/60 p-3.5 text-[13.5px]">
            <p className="flex items-center gap-1.5 text-[12.5px] text-muted">
              <Mail size={13} className="shrink-0" aria-hidden /> <span className="min-w-0 break-all">Email pour {to}</span>
            </p>
            <p className="mt-2 font-medium">{mail.title}</p>
            <p className="mt-1 whitespace-pre-line text-fg/80">
              Bonjour {first}, {mail.message}
            </p>
            {price && <p className="mt-1.5">Prix : <b>{price}</b></p>}
            {extra && <p className="mt-1.5">{extra}</p>}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-[13.5px] text-muted">
            <BellOff size={14} className="shrink-0" aria-hidden />
            {mail && !to ? "Pas d'adresse email : le client ne sera pas prévenu." : "Le client ne recevra rien."}
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            disabled={pending}
            onClick={() => onConfirm(sends)}
            className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-medium transition disabled:opacity-60 ${
              danger ? "bg-red-400/15 text-red-300 hover:bg-red-400/25" : "bg-accent text-on-accent hover:brightness-110"
            }`}
          >
            {pending && <LoaderCircle size={16} className="animate-spin" aria-hidden />}
            {confirmLabel}
          </button>
          <button type="button" disabled={pending} onClick={onClose} className="min-h-12 rounded-xl border border-line px-4 text-[15px] text-fg/80 transition hover:bg-fg/5">
            Pas maintenant
          </button>
        </div>
      </div>
    </dialog>
  );
}
