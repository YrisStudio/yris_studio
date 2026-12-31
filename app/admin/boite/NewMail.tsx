"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, LoaderCircle, Send } from "lucide-react";
import { useAction } from "../useAction";
import { sendNewMail } from "./actions";

const field = "min-h-11 w-full rounded-lg border border-line bg-bg/60 px-3 text-base text-fg outline-none focus:border-accent sm:text-[14px]";

// Écrire à quelqu'un, depuis contact@.
export default function NewMail({ to: startTo, subject: startSubject, contacts }: { to: string; subject: string; contacts: { email: string; name: string }[] }) {
  const [pending, start] = useAction();
  const [to, setTo] = useState(startTo);
  const [subject, setSubject] = useState(startSubject);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ to: string; key: string } | null>(null);

  const send = () =>
    start(async () => {
      const res = await sendNewMail(to, subject, text).catch(() => null);
      if (res?.sent) setSent(res.sent);
      else setError(res?.message ?? "La connexion a coupé. Regarde dans « Envoyés » si ton mail est parti, avant de réessayer.");
    });

  if (sent)
    return (
      <div role="status" className="rounded-2xl border border-accent/25 bg-accent/[0.04] p-5">
        <p className="flex items-start gap-2.5 text-[15px] font-medium">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0 text-accent" aria-hidden />
          <span className="min-w-0 break-words">Mail envoyé à {sent.to}</span>
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/admin/boite?${new URLSearchParams({ v: "envoyes", c: sent.key })}`} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3.5 text-[14px] hover:border-line-strong">
            Voir le mail
          </Link>
          <button
            type="button"
            onClick={() => {
              setSent(null);
              setTo("");
              setSubject("");
              setText("");
              setError("");
            }}
            className="min-h-11 rounded-lg px-3.5 text-[14px] text-muted hover:text-fg"
          >
            Écrire un autre mail
          </button>
        </div>
      </div>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        send();
      }}
      className="space-y-3.5 rounded-2xl border border-line bg-panel p-4 sm:p-5"
    >
      <h2 className="text-[16px] font-medium">Nouveau message</h2>
      <label className="block text-[13px] text-muted">
        À
        <input value={to} onChange={(e) => setTo(e.target.value)} list="contacts" inputMode="email" autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="prenom@gmail.com" className={`${field} mt-1`} />
      </label>
      <datalist id="contacts">
        {contacts.map((c) => (
          <option key={c.email} value={c.email}>
            {c.name}
          </option>
        ))}
      </datalist>
      <label className="block text-[13px] text-muted">
        Objet
        <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} className={`${field} mt-1`} />
      </label>
      <label className="block text-[13px] text-muted">
        Message
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} maxLength={20000} placeholder="Bonjour…" className={`${field} mt-1 resize-y py-2.5 leading-relaxed`} />
      </label>
      {error && (
        <p role="alert" className="text-[13.5px] text-red-300">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="submit"
          disabled={pending || !to.trim() || !subject.trim() || !text.trim()}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-[14px] font-medium text-on-accent hover:brightness-110 disabled:opacity-50"
        >
          {pending ? <LoaderCircle size={15} className="animate-spin" aria-hidden /> : <Send size={15} aria-hidden />} Envoyer
        </button>
        <p className="text-[13px] text-muted">Envoyé depuis contact@yris-studio.com. La réponse arrivera ici.</p>
      </div>
    </form>
  );
}
