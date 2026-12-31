"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Download, LoaderCircle, MailCheck, Paperclip, Send, Undo2, UserRound } from "lucide-react";
import ModelButton from "../ModelButton";
import { useAction } from "../useAction";
import { assignThread, markSender, replyThread, setThreadStatus } from "./actions";
import { clientKey } from "@/lib/clients";
import { openableFile, splitQuote, stripGroupFooter, type InboxMessage, type InboxThread } from "@/lib/inbox";
import type { PersoValues } from "@/lib/perso";

const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });
const quiet = "inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-[13.5px] text-fg/85 transition hover:border-line-strong hover:text-fg disabled:opacity-60";

export type LinkedOrder = {
  id: string;
  name: string;
  action: string;
  pill: string;
  models: { slug: string; name: string; values: PersoValues }[];
  files: { name: string; url: string }[];
};

function Message({ m, who, known }: { m: InboxMessage; who: string; known: boolean }) {
  const [showHtml, setShowHtml] = useState(false);
  const { body, quote } = splitQuote(stripGroupFooter(m.text_body ?? ""));
  const out = m.direction === "out";
  return (
    <article className={`rounded-2xl border p-4 ${out ? "border-accent/25 bg-accent/[0.04]" : "border-line bg-panel"}`}>
      <header className="mb-2 flex flex-wrap items-baseline gap-x-2 text-[12.5px] text-muted">
        <span className="font-medium text-fg">{out ? `Yris${m.author_email ? ` · ${m.author_email.split("@")[0]}` : ""}` : who}</span>
        {!out && known && who !== m.contact_email && <span className="break-all">{m.contact_email}</span>}
        <span className="ml-auto font-mono text-[11.5px]">{dateTime.format(new Date(m.received_at))}</span>
      </header>
      {showHtml && m.html_body ? (
        // Mail d'origine affiché dans un cadre isolé : aucun script, aucun accès au gestionnaire.
        <iframe sandbox="" srcDoc={m.html_body} title="Mail d'origine" className="h-[480px] w-full rounded-lg border border-line bg-white" />
      ) : (
        <p className="whitespace-pre-line break-words text-[14.5px] leading-relaxed">{body || <span className="text-muted">Ce mail n&apos;a pas de texte simple.{m.html_body && " Touche « Voir le mail d'origine »."}</span>}</p>
      )}
      {!showHtml && quote && (
        <details className="mt-2 text-[12.5px] text-muted">
          <summary className="cursor-pointer py-1.5">Message précédent</summary>
          <p className="mt-1 whitespace-pre-line border-l-2 border-line pl-3">{quote}</p>
        </details>
      )}
      {(m.attachments.length > 0 || m.html_body) && (
        <footer className="mt-3 flex flex-wrap items-center gap-2">
          {m.attachments.map((a) =>
            openableFile(a.filename) ? (
              <a key={a.id} href={`/admin/boite/piece/${m.id}/${encodeURIComponent(a.id)}`} target="_blank" rel="noreferrer" className={`${quiet} max-w-full`}>
                <Download size={14} className="shrink-0" aria-hidden /> <span className="truncate">{a.filename}</span>
              </a>
            ) : (
              <span key={a.id} className="inline-flex max-w-full items-center gap-1.5 text-[12.5px] text-muted">
                <Paperclip size={13} className="shrink-0" aria-hidden /> <span className="truncate">{a.filename}</span> (à ouvrir dans Gmail)
              </span>
            ),
          )}
          {m.html_body && (
            <button type="button" onClick={() => setShowHtml((v) => !v)} className="ml-auto min-h-10 text-[13px] text-muted underline-offset-2 hover:text-fg hover:underline">
              {showHtml ? "Texte simple" : "Voir le mail d'origine"}
            </button>
          )}
        </footer>
      )}
    </article>
  );
}

export default function ThreadView({
  thread,
  who,
  messages,
  team,
  replies,
  order,
  back,
}: {
  thread: InboxThread;
  who: string; // nom de la personne, ou son adresse
  messages: InboxMessage[];
  team: string[];
  replies: { title: string; body: string }[];
  order: LinkedOrder | null;
  back: string; // où retourner une fois le mail rangé
}) {
  const router = useRouter();
  const [pending, start] = useAction();
  const [text, setText] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [problem, setProblem] = useState("");
  const done = thread.status === "traité";
  const ad = thread.kind === "pub";
  const known = thread.contactEmail.includes("@"); // expéditeur lisible
  const people = thread.assignedTo && !team.includes(thread.assignedTo) ? [...team, thread.assignedTo] : team;

  const change = (fn: () => Promise<{ status: string; message?: string }>, done?: () => void) =>
    start(async () => {
      const res = await fn().catch(() => null);
      const ok = res?.status === "success";
      setProblem(ok ? "" : (res?.message ?? "Ça n'a pas marché. Vérifie ta connexion et réessaie."));
      if (ok) done?.();
    });
  // Rangé : on retourne à la liste d'où on vient.
  const file = () => change(() => setThreadStatus(thread.key, "traité"), () => router.push(back));
  const markAd = () => {
    if (confirm(`Tous les mails de ${thread.contactEmail} iront dans « Pubs », ceux déjà reçus et les prochains. C'est bien une pub ?`)) change(() => markSender(thread.key, true), () => router.push(back));
  };
  const send = () =>
    start(async () => {
      const res = await replyThread(thread.key, text).catch(() => null);
      const ok = res?.status === "success";
      setMessage({ ok, text: res?.message ?? "La connexion a coupé. Recharge la page pour voir si ta réponse est partie." });
      if (ok) setText("");
    });

  return (
    <div className="space-y-3">
      {/* En-tête : le sujet, la personne, ranger */}
      <div className="rounded-2xl border border-line bg-panel p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-44">
            <h2 className="break-words text-[16px] font-medium">{thread.subject}</h2>
            {known && (
              <Link href={`/admin/clients/${clientKey(thread.contactEmail)}`} className="mt-1 inline-flex min-h-10 max-w-full items-center gap-1.5 text-[13px] text-muted hover:text-fg">
                <UserRound size={14} className="shrink-0" aria-hidden />
                <span className="truncate">{who !== thread.contactEmail ? `${who} · ${thread.contactEmail}` : who}</span>
              </Link>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!ad && people.length > 1 && (
              <select
                value={thread.assignedTo ?? ""}
                disabled={pending}
                onChange={(e) => change(() => assignThread(thread.key, e.target.value))}
                aria-label="Qui s'en occupe"
                className="min-h-10 rounded-lg border border-line bg-bg/60 px-2 text-base text-fg outline-none focus:border-accent sm:text-[13px]"
              >
                <option value="">Personne</option>
                {people.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            )}
            {!ad && done && (
              <span className="inline-flex items-center gap-1 text-[13.5px] text-accent">
                <Check size={15} aria-hidden /> Rangé
              </span>
            )}
            {!ad && (
              <button type="button" disabled={pending} onClick={() => (done ? change(() => setThreadStatus(thread.key, "nouveau")) : file())} className={quiet}>
                {done ? <Undo2 size={15} aria-hidden /> : <Check size={15} aria-hidden />} {done ? "Remettre à trier" : "Ranger"}
              </button>
            )}
            {known && (thread.kind === "client" || thread.kind === "auto") && (
              <button type="button" disabled={pending} onClick={markAd} className="min-h-10 rounded-lg px-2 text-[13.5px] text-muted hover:text-fg disabled:opacity-60">
                C&apos;est une pub
              </button>
            )}
            {ad && (
              <button type="button" disabled={pending} onClick={() => change(() => markSender(thread.key, false))} className={quiet}>
                <MailCheck size={15} aria-hidden /> Ce n&apos;est pas une pub
              </button>
            )}
          </div>
        </div>
        {ad && <p className="mt-2 text-[13px] text-muted">Ce mail est dans « Pubs ». Si c&apos;est un vrai client, clique sur le bouton : tous ses mails reviendront avec les autres.</p>}
        {problem && (
          <p role="alert" className="mt-2 text-[13px] text-red-300">
            {problem}
          </p>
        )}
        {/* La commande dont parle le mail : ce qu'il y a à télécharger, et où aller */}
        {order && (
          <div className="mt-3 border-t border-line pt-3">
            <p className="flex flex-wrap items-center gap-2 text-[14px]">
              <span className="font-medium">{order.name}</span>
              <span className={`rounded-md px-2 py-0.5 text-[12.5px] ${order.pill}`}>{order.action}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {order.models.map((x, i) => (
                <ModelButton key={i} slug={x.slug} values={x.values} label={order.models.length > 1 ? `Modèle : ${x.name}` : undefined} />
              ))}
              {order.files.map((f) => (
                <a key={f.name} href={f.url} download={f.name} target="_blank" rel="noreferrer" className={`${quiet} max-w-full`}>
                  <Download size={14} className="shrink-0" aria-hidden /> <span className="truncate">{f.name}</span>
                </a>
              ))}
              <Link href={`/admin/commandes/${order.id}`} className={quiet}>
                Voir la commande
              </Link>
            </div>
          </div>
        )}
      </div>

      {messages.map((m) => (
        <Message key={m.id} m={m} who={who} known={known} />
      ))}

      {/* Réponse */}
      {!known && <p className="px-1 text-[13px] text-muted">L&apos;adresse de l&apos;expéditeur est illisible : on ne peut pas répondre d&apos;ici.</p>}
      <form
        hidden={!known}
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) send();
        }}
        className="rounded-2xl border border-line bg-panel p-4"
      >
        <label htmlFor="reply" className="mb-2 block text-[13px] text-muted">
          Répondre à <span className="break-all text-fg">{thread.contactEmail}</span>, depuis contact@yris-studio.com
        </label>
        {replies.length > 0 && (
          <select
            value=""
            onChange={(e) => {
              const r = replies[Number(e.target.value)];
              const first = who.includes("@") ? "" : who.trim().split(/\s+/)[0];
              if (r) setText(r.body.replace(/\{prénom\}/g, first).replace(/Bonjour ,/, "Bonjour,"));
            }}
            aria-label="Réponse toute faite"
            className="mb-2 min-h-10 w-full rounded-lg border border-line bg-bg/60 px-2.5 text-base text-muted outline-none focus:border-accent sm:w-auto sm:text-[13px]"
          >
            <option value="">Réponse toute faite…</option>
            {replies.map((r, i) => (
              <option key={i} value={i}>
                {r.title}
              </option>
            ))}
          </select>
        )}
        <textarea
          id="reply"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          placeholder="Bonjour…"
          className="w-full resize-y rounded-lg border border-line bg-bg/60 px-3 py-2.5 text-base leading-relaxed text-fg outline-none focus:border-accent sm:text-[14px]"
        />
        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending || !text.trim()}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-[14px] font-medium text-on-accent hover:brightness-110 disabled:opacity-50"
          >
            {pending ? <LoaderCircle size={15} className="animate-spin" aria-hidden /> : <Send size={15} aria-hidden />}
            Envoyer
          </button>
          {message && (
            <p role="status" className={`text-[13px] ${message.ok ? "text-accent" : "text-red-300"}`}>
              {message.text}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
