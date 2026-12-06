"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { CheckCircle2, Lightbulb, LoaderCircle, Minus, Paperclip, Plus, Ruler, ShoppingBag, X } from "lucide-react";
import { prepareUpload, sendRequest, type RequestState } from "./actions";
import Link from "next/link";
import { ClientChoice, CompanyFields } from "@/components/CompanyFields";
import { useEspace } from "@/lib/espace";
import { MAX_FILE_BYTES, MAX_FILES_BYTES, MAX_FILES_COUNT, formatPrice, requestTypes, type CompanyInfo, type RequestType } from "@/lib/site";

// Seuls les articles à prix fixe se commandent directement (fournis par la page).
type Orderable = { slug: string; name: string; priceCents: number | null };

export type FormUser = { name: string; email: string } | null;

const field =
  "w-full rounded-lg border border-line-strong bg-panel-2 px-3.5 py-2.5 text-[15px] text-fg outline-none transition placeholder:text-muted/60 focus:border-accent focus:ring-4 focus:ring-accent/15 aria-[invalid=true]:border-red-500";
const label = "mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted";
const MAX_QTY = 1000;

const icons = { commande: ShoppingBag, "sur-mesure": Ruler, projet: Lightbulb } as const;

const placeholders: Record<RequestType, string> = {
  commande: "Couleur souhaitée, précisions… (facultatif)",
  "sur-mesure":
    "Ex. : clip de fixation du panneau de porte avant gauche, Peugeot 208 de 2016. La pièce d'origine est cassée en deux.",
  projet: "Votre idée, à quoi elle sert, les quantités envisagées, une échéance…",
};

// Ce qui nous aide à chiffrer vite, selon le type de demande.
const tips: Partial<Record<RequestType, string[]>> = {
  "sur-mesure": ["À quoi sert la pièce", "Ses dimensions, même approximatives", "Une photo, même de la pièce cassée"],
  projet: ["L'usage", "La quantité", "Une date souhaitée"],
};

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-red-400">
      {msg}
    </p>
  );
}

// Titre d'étape numéroté : le formulaire se lit de haut en bas, une question à la fois.
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="flex items-center gap-3 text-lg font-medium tracking-tight">
        <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line-strong bg-panel-2 font-mono text-xs text-fg/80">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Quantity() {
  const [qty, setQty] = useState(1);
  const set = (n: number) => setQty(Math.min(Math.max(n || 1, 1), MAX_QTY));
  return (
    <div>
      <label htmlFor="quantity" className={label}>Quantité</label>
      <div className="inline-flex items-center rounded-lg border border-line-strong bg-panel-2">
        <button type="button" onClick={() => set(qty - 1)} disabled={qty <= 1} aria-label="Moins" className="p-3 text-muted hover:text-fg disabled:opacity-30">
          <Minus size={15} />
        </button>
        <input
          id="quantity"
          name="quantity"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_QTY}
          value={qty}
          onChange={(e) => set(parseInt(e.target.value))}
          className="w-14 bg-transparent text-center font-mono text-[15px] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button type="button" onClick={() => set(qty + 1)} aria-label="Plus" className="p-3 text-muted hover:text-fg">
          <Plus size={15} />
        </button>
      </div>
    </div>
  );
}

// Envoie un fichier au stockage par son lien signé, avec la progression (fetch ne la donne pas).
function putFile(url: string, file: File, onProgress: (sent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (ev) => onProgress(ev.loaded);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("réseau"));
    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    xhr.send(body);
  });
}

const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} Ko` : `${(n / 1024 / 1024).toFixed(1)} Mo`);

export default function RequestForm({
  initialType,
  initialArticle,
  orderable,
  initialDetails,
  user,
  loginHref,
  requireLogin,
  initialPro = false,
  company = null,
}: {
  initialType: RequestType;
  initialArticle?: string;
  orderable: Orderable[];
  initialDetails?: string;
  user: FormUser;
  loginHref: string;
  requireLogin: boolean;
  // Formulaire ouvert depuis l'espace Entreprises, ou client dont le compte porte une société.
  initialPro?: boolean;
  company?: CompanyInfo | null;
}) {
  const [state, action, pending] = useActionState<RequestState, FormData>(sendRequest, { status: "idle" });
  const [type, setType] = useState<RequestType>(initialType);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  // Particulier ou entreprise : choix du visiteur, sinon l'espace d'où il vient.
  const espace = useEspace();
  const [proChoice, setPro] = useState<boolean | null>(null);
  const pro = proChoice ?? (initialPro || espace === "entreprise");
  const [delivery, setDelivery] = useState<"livraison" | "retrait">("livraison");
  // Client connecté : nom et email sont déjà connus, on les replie sur une ligne.
  const known = Boolean(user?.name && user?.email);
  const [editContact, setEditContact] = useState(!known);
  const formRef = useRef<HTMLFormElement>(null);

  const e = state.errors ?? {};
  const total = files.reduce((n, f) => n + f.size, 0);
  // Jusqu'à 4 Mo, les fichiers partent avec le formulaire (et en pièce jointe de l'email) ;
  // au-delà, directement au stockage, 50 Mo par fichier.
  const big = files.find((f) => f.size > MAX_FILE_BYTES);
  const localMsg = big
    ? `« ${big.name} » dépasse 50 Mo. Retirez-le, ou envoyez-le par email après votre demande.`
    : files.length > MAX_FILES_COUNT
      ? `${MAX_FILES_COUNT} fichiers au maximum.`
      : undefined;
  const [upload, setUpload] = useState<{ key: string; id: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadErr, setUploadErr] = useState<string>();
  const filesMsg = localMsg ?? uploadErr ?? e.files;
  const busy = pending || progress !== null;

  // Après une erreur, on amène directement au premier champ à corriger.
  useEffect(() => {
    if (state.status !== "error") return;
    requestAnimationFrame(() => {
      const bad = formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]");
      bad?.scrollIntoView({ behavior: "smooth", block: "center" });
      bad?.focus({ preventScroll: true });
    });
  }, [state]);

  if (state.status === "success") {
    return (
      <div role="status" className="py-10 text-center">
        <CheckCircle2 className="mx-auto size-14 text-emerald-400" strokeWidth={1.5} aria-hidden />
        <p className="mt-5 text-3xl font-medium tracking-tight">Demande envoyée.</p>
        <p className="mt-2 text-lg text-muted">Merci ! On revient vers vous sous 48 heures.</p>
        {state.saved && (
          <Link href="/compte" className="mt-6 inline-flex text-sm font-medium text-accent-2 hover:text-white">
            Suivre ma demande dans mon compte →
          </Link>
        )}
      </div>
    );
  }

  // On soumet nous-mêmes : React ne vide pas le formulaire en cas d'erreur, et on joint les fichiers choisis.
  async function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (localMsg || busy) return;
    const fd = new FormData(ev.currentTarget);
    fd.delete("files");
    if (type !== "commande" && files.length) {
      if (total <= MAX_FILES_BYTES) for (const f of files) fd.append("files", f);
      else {
        const id = await sendBig();
        if (!id) return;
        fd.set("upload_id", id);
      }
    }
    startTransition(() => action(fd));
  }

  // Envoi direct des gros fichiers, une seule fois tant que la liste ne change pas.
  async function sendBig() {
    const key = files.map((f) => `${f.name}:${f.size}`).join("|");
    if (upload?.key === key) return upload.id;
    setUploadErr(undefined);
    setProgress(0);
    try {
      const plan = await prepareUpload(files.map((f) => ({ name: f.name, size: f.size })));
      if (!plan) throw new Error("Les fichiers dépassent 4 Mo au total. Envoyez-les plutôt par email après votre demande.");
      if ("error" in plan) throw new Error(plan.error);
      const sent = files.map(() => 0);
      await Promise.all(
        plan.uploads.map((u, i) =>
          putFile(u.url, files[i], (n) => {
            sent[i] = n;
            setProgress(sent.reduce((a, b) => a + b, 0) / total);
          }),
        ),
      );
      setUpload({ key, id: plan.id });
      return plan.id;
    } catch (err) {
      const msg = err instanceof Error && !/^HTTP|réseau/.test(err.message) ? err.message : null;
      setUploadErr(msg ?? "L'envoi des fichiers a échoué. Vérifiez votre connexion et réessayez.");
      return null;
    } finally {
      setProgress(null);
    }
  }

  function addFiles(list: FileList | null) {
    const added = Array.from(list ?? []);
    if (!added.length) return;
    setFiles((cur) => [...cur, ...added.filter((f) => !cur.some((c) => c.name === f.name && c.size === f.size))]);
  }

  const showForm = !(type === "commande" && requireLogin);
  const isQuote = type !== "commande";

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-10">
      <div className="hidden" aria-hidden>
        <label>
          Ne pas remplir
          <input name="site_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Step n={1} title="Que souhaitez-vous ?">
        <div role="radiogroup" aria-label="Type de demande" className="grid gap-2 sm:grid-cols-3">
          {requestTypes.map((t) => {
            const Icon = icons[t.id];
            return (
              <label
                key={t.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-panel-2 p-3.5 transition hover:border-fg/30 has-[:checked]:border-accent has-[:checked]:bg-accent/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent sm:flex-col sm:gap-2"
              >
                <input type="radio" name="type" value={t.id} checked={type === t.id} onChange={() => setType(t.id)} className="sr-only" />
                <Icon size={20} className="mt-0.5 shrink-0 text-accent-2 sm:mt-0" aria-hidden />
                <span>
                  <span className="block text-[15px] font-medium">{t.title}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted">{t.text}</span>
                </span>
              </label>
            );
          })}
        </div>
      </Step>

      {!showForm ? (
        <div className="rounded-xl border border-line-strong bg-panel-2 p-6 text-center">
          <p className="text-lg font-medium tracking-tight">Connectez-vous pour commander.</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
            Votre commande sera enregistrée dans votre compte, avec vos favoris et votre historique.
          </p>
          <Link
            href={loginHref}
            className="shine mt-5 inline-flex rounded-lg bg-gradient-to-b from-accent-2 to-accent px-5 py-2.5 text-sm font-medium text-on-accent"
          >
            Se connecter ou créer un compte
          </Link>
        </div>
      ) : (
        <>
          <Step n={2} title={type === "commande" ? "L'article" : type === "projet" ? "Votre projet" : "Votre pièce"}>
            {type === "commande" && (
              <div>
                <label htmlFor="article" className={label}>Article</label>
                <select
                  id="article"
                  name="article"
                  defaultValue={orderable.some((p) => p.slug === initialArticle) ? initialArticle : orderable[0]?.slug}
                  className={field}
                >
                  {orderable.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name} · {formatPrice(p.priceCents)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="details" className={label}>
                {type === "commande" ? (
                  <>Précisions <span className="normal-case tracking-normal">(facultatif)</span></>
                ) : (
                  "Décrivez-la en quelques mots"
                )}
              </label>
              <textarea
                id="details"
                name="details"
                rows={type === "commande" ? 3 : 5}
                defaultValue={initialDetails}
                placeholder={placeholders[type]}
                aria-invalid={!!e.details}
                aria-describedby={e.details ? "details-err" : tips[type] ? "details-tips" : undefined}
                className={`${field} resize-y`}
              />
              <FieldError id="details-err" msg={e.details} />
              {tips[type] && (
                <ul id="details-tips" className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Ce qui nous aide">
                  {tips[type]!.map((t) => (
                    <li key={t} className="rounded-full border border-line bg-panel-2 px-2.5 py-1 text-xs text-muted">
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {isQuote && (
              <div>
                <span className={label}>
                  Fichiers ou photos <span className="normal-case tracking-normal">(facultatif)</span>
                </span>
                <label
                  htmlFor="files"
                  onDragOver={(ev) => {
                    ev.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(ev) => {
                    ev.preventDefault();
                    setDragging(false);
                    addFiles(ev.dataTransfer.files);
                  }}
                  className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed bg-panel-2 px-4 py-6 text-center transition-colors hover:border-accent ${dragging ? "border-accent bg-accent/[0.06]" : "border-line-strong"}`}
                >
                  <Paperclip className="size-5 text-accent-2" aria-hidden />
                  <span className="text-[15px]">
                    <span className="font-medium text-accent-2">Choisir</span> ou glisser ici
                  </span>
                  <span className="text-xs text-muted">Photo, STL, 3MF, OBJ, STEP ou PDF · jusqu&apos;à 50 Mo par fichier</span>
                </label>
                <input
                  id="files"
                  type="file"
                  multiple
                  accept=".stl,.3mf,.obj,.step,.stp,.jpg,.jpeg,.png,.heic,.webp,.pdf"
                  onChange={(ev) => {
                    addFiles(ev.target.files);
                    ev.target.value = "";
                  }}
                  aria-describedby={filesMsg ? "files-err" : undefined}
                  className="sr-only"
                />
                {files.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5">
                    {files.map((f, i) => (
                      <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-lg border border-line bg-panel-2 py-1.5 pl-3 pr-1.5 text-sm">
                        <span className="min-w-0 flex-1 truncate">{f.name}</span>
                        <span className="font-mono text-xs text-muted">{kb(f.size)}</span>
                        <button
                          type="button"
                          onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}
                          aria-label={`Retirer ${f.name}`}
                          className="rounded-md p-1.5 text-muted hover:bg-fg/10 hover:text-fg"
                        >
                          <X size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {progress !== null && (
                  <div className="mt-2.5" role="status">
                    <div className="h-1.5 overflow-hidden rounded-full bg-fg/10">
                      <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                    </div>
                    <p className="mt-1.5 font-mono text-xs text-muted">Envoi des fichiers… {Math.round(progress * 100)} %</p>
                  </div>
                )}
                <FieldError id="files-err" msg={filesMsg} />
              </div>
            )}

            <Quantity />
          </Step>

          <Step n={3} title="Vos coordonnées">
            <ClientChoice pro={pro} onChange={setPro} />
            {pro && <CompanyFields initial={company} errors={e} field={field} label={label} />}
            {!(editContact || e.name || e.email) ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-panel-2 px-4 py-3">
                <input type="hidden" name="name" value={user!.name} />
                <input type="hidden" name="email" value={user!.email} />
                <p className="min-w-0 text-sm">
                  <span className="font-medium">{user!.name}</span>
                  <span className="block truncate text-muted">{user!.email}</span>
                </p>
                <button type="button" onClick={() => setEditContact(true)} className="shrink-0 text-sm font-medium text-accent-2 hover:text-fg">
                  Modifier
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className={label}>Nom</label>
                  <input
                    id="name"
                    name="name"
                    defaultValue={user?.name}
                    autoComplete="name"
                    aria-invalid={!!e.name}
                    aria-describedby={e.name ? "name-err" : undefined}
                    className={field}
                  />
                  <FieldError id="name-err" msg={e.name} />
                </div>
                <div>
                  <label htmlFor="email" className={label}>Email</label>
                  <input
                    id="email"
                    name="email"
                    defaultValue={user?.email}
                    type="email"
                    autoComplete="email"
                    aria-invalid={!!e.email}
                    aria-describedby={e.email ? "email-err" : undefined}
                    className={field}
                  />
                  <FieldError id="email-err" msg={e.email} />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="phone" className={label}>
                Téléphone <span className="normal-case tracking-normal">(facultatif)</span>
              </label>
              <input id="phone" name="phone" type="tel" autoComplete="tel" className={field} />
            </div>
          </Step>

          <Step n={4} title="Réception">
            <div role="radiogroup" aria-label="Réception" className="grid grid-cols-2 gap-2">
              {(
                [
                  ["livraison", "Livraison", "À votre adresse"],
                  ["retrait", "Retrait", "En main propre"],
                ] as const
              ).map(([id, title, sub]) => (
                <label
                  key={id}
                  className="cursor-pointer rounded-xl border border-line bg-panel-2 px-4 py-3 transition hover:border-fg/30 has-[:checked]:border-accent has-[:checked]:bg-accent/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
                >
                  <input type="radio" name="delivery" value={id} checked={delivery === id} onChange={() => setDelivery(id)} className="sr-only" />
                  <span className="block text-[15px] font-medium">{title}</span>
                  <span className="block text-[13px] text-muted">{sub}</span>
                </label>
              ))}
            </div>
            {delivery === "livraison" && (
              <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
                <div className="sm:col-span-2">
                  <label htmlFor="address" className={label}>Adresse</label>
                  <input
                    id="address"
                    name="address"
                    autoComplete="street-address"
                    placeholder="12 rue des Lilas"
                    aria-invalid={!!e.address}
                    aria-describedby={e.address ? "address-err" : undefined}
                    className={field}
                  />
                  <FieldError id="address-err" msg={e.address} />
                </div>
                <div>
                  <label htmlFor="postal_code" className={label}>Code postal</label>
                  <input id="postal_code" name="postal_code" autoComplete="postal-code" inputMode="numeric" className={field} />
                </div>
                <div>
                  <label htmlFor="city" className={label}>Ville</label>
                  <input id="city" name="city" autoComplete="address-level2" className={field} />
                </div>
              </div>
            )}
          </Step>

          <div className="space-y-4 border-t border-line pt-8">
            {state.message && (
              <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {state.message}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-accent-2 to-accent px-6 py-3.5 text-[15px] font-medium text-on-accent shadow-[0_8px_30px_-8px_rgb(74_222_128/0.7),inset_0_1px_0_rgb(255_255_255/0.25)] transition hover:brightness-110 disabled:opacity-60"
            >
              {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden />}
              {progress !== null ? "Envoi des fichiers…" : pending ? "Envoi…" : isQuote ? "Demander mon devis gratuit" : "Envoyer la commande"}
            </button>
            <p className="text-center text-sm text-muted">
              {isQuote ? "Gratuit et sans engagement · réponse sous 48 h" : "On vous confirme la commande sous 48 h"}
            </p>
            <p className="text-center text-xs leading-relaxed text-muted">
              Vos informations et fichiers servent uniquement à traiter votre demande. Voir notre{" "}
              <Link href="/confidentialite" className="underline hover:text-fg">politique de confidentialité</Link> et nos{" "}
              <Link href="/cgv" className="underline hover:text-fg">conditions de vente</Link>.
            </p>
          </div>
        </>
      )}
    </form>
  );
}
