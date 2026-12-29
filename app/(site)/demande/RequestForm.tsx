"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle2, LoaderCircle, Paperclip, X } from "lucide-react";
import { prepareUpload, sendRequest, type RequestState } from "./actions";
import Link from "next/link";
import { ClientChoice, CompanyFields } from "@/components/CompanyFields";
import { Stepper } from "@/components/CartDrawer";
import { fieldCls as field, labelCls as label, mainBtn, PrimaryLink, TextLink } from "@/components/ui";
import ObjectView from "@/components/three/ObjectView";
import { checkValues, defaultValues, persoById, persoHref, persoImage, persoLines, valuesFromHash } from "@/lib/perso";
import { useEspace } from "@/lib/espace";
import { MAX_FILE_BYTES, MAX_FILES_BYTES, MAX_FILES_COUNT, formatPrice, requestTypes, type CompanyInfo, type RequestType } from "@/lib/site";

// Seuls les articles à prix fixe se commandent directement (fournis par la page).
type Orderable = { slug: string; name: string; priceCents: number | null };

export type FormUser = { name: string; email: string } | null;

const MAX_QTY = 1000;

// Grandes cases à choisir : un trait noir autour de celle qui est cochée.
const choice =
  "cursor-pointer rounded-2xl border border-line-strong bg-panel-2 px-5 py-4 transition hover:border-fg has-[:checked]:border-fg has-[:checked]:ring-1 has-[:checked]:ring-fg has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent";
const optional = <span className="font-normal text-muted">(facultatif)</span>;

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
    <p id={id} className="mt-1.5 text-[15px] text-red-700">
      {msg}
    </p>
  );
}

// Une question à la fois, de haut en bas.
function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5">
      <h2 className="titre text-[26px] sm:text-[30px]">{title}</h2>
      {children}
    </section>
  );
}

function Quantity() {
  const [qty, setQty] = useState(1);
  return (
    <div>
      <span className={label}>Quantité</span>
      <Stepper qty={qty} name="votre pièce" onChange={setQty} min={1} max={MAX_QTY} big field="quantity" />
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

const watchHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export default function RequestForm({
  initialType,
  objectId,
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
  // Objet personnalisé réglé sur le site : ses réglages sont dans l'adresse, après le #.
  objectId?: string;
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
  const hash = useSyncExternalStore(watchHash, () => window.location.hash, () => "");
  const object = objectId ? persoById(objectId) : undefined;
  const chosen = object ? { ...defaultValues(object), ...valuesFromHash(object, hash) } : null;
  const ready = object ? checkValues(object, chosen) : null;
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
  const sent = useRef<HTMLDivElement>(null);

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
    // Envoyée : la page raccourcit d'un coup, on remonte sur la confirmation.
    if (state.status === "success") sent.current?.scrollIntoView({ block: "center" });
    if (state.status !== "error") return;
    requestAnimationFrame(() => {
      const bad = formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]");
      bad?.scrollIntoView({ behavior: "smooth", block: "center" });
      bad?.focus({ preventScroll: true });
    });
  }, [state]);

  if (state.status === "success") {
    return (
      <div ref={sent} role="status" className="rounded-tile bg-panel px-6 py-16 text-center">
        <CheckCircle2 className="mx-auto size-16 text-accent" strokeWidth={1.5} aria-hidden />
        <p className="titre mt-5 text-[34px]">Demande envoyée</p>
        <p className="mt-2 text-[18px] text-muted">Merci ! On revient vers vous sous 48 heures.</p>
        {state.saved && (
          <div className="mt-6">
            <TextLink href="/compte">Suivre ma demande</TextLink>
          </div>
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
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-14">
      <div className="hidden" aria-hidden>
        <label>
          Ne pas remplir
          <input name="site_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {object && chosen ? (
        <section className="overflow-hidden rounded-tile bg-panel sm:grid sm:grid-cols-[1fr_1.1fr] sm:items-center">
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="objet" value={object.id} />
          <input type="hidden" name="reglages" value={ready ? JSON.stringify(ready) : ""} />
          <ObjectView
            product={object}
            values={chosen}
            label={object.name}
            idle
            className="h-64 w-full sm:h-80"
            // eslint-disable-next-line @next/next/no-img-element -- image fixe déjà optimisée, le temps que la 3D arrive
            poster={<img src={persoImage(object)} alt="" className="size-full object-contain" />}
          />
          <div className="px-6 pb-7 sm:py-7 sm:pl-2 sm:pr-8">
            <h2 className="titre text-[26px]">{object.name}</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-[16px]">
              {persoLines(object, chosen).map((l) => (
                <div key={l.id} className="contents">
                  <dt className="text-muted">{l.label}</dt>
                  <dd className="min-w-0 break-words">{l.value}</dd>
                </div>
              ))}
            </dl>
            {!ready && <p className="mt-3 text-[15px] text-red-700">Il manque un réglage : complétez l&apos;objet avant d&apos;envoyer votre demande.</p>}
            <Link href={persoHref(object, chosen)} className="rond mt-4 inline-block font-semibold text-accent underline-offset-4 hover:underline">
              {ready ? "Modifier" : "Compléter l'objet"}
            </Link>
          </div>
        </section>
      ) : (
      <Step title="Que souhaitez-vous ?">
        <div role="radiogroup" aria-label="Type de demande" className="grid gap-3 sm:grid-cols-3">
          {requestTypes.map((t) => (
            <label key={t.id} className={choice}>
              <input type="radio" name="type" value={t.id} checked={type === t.id} onChange={() => setType(t.id)} className="sr-only" />
              <span className="rond block font-semibold">{t.title}</span>
              <span className="mt-1 block text-[15px] leading-snug text-muted">{t.text}</span>
            </label>
          ))}
        </div>
      </Step>
      )}

      {!showForm ? (
        <div className="rounded-tile bg-panel px-6 py-12 text-center">
          <p className="titre text-[28px]">Connectez-vous pour commander</p>
          <p className="mx-auto mt-2 max-w-sm text-muted">Votre commande sera enregistrée dans votre compte, avec vos favoris et votre historique.</p>
          <div className="mt-6">
            <PrimaryLink href={loginHref}>Se connecter ou créer un compte</PrimaryLink>
          </div>
        </div>
      ) : (
        <>
          <Step title={object ? "Une précision ?" : type === "commande" ? "L'article" : type === "projet" ? "Votre projet" : "Votre pièce"}>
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
                {type === "commande" || object ? (
                  <>Précisions {optional}</>
                ) : (
                  "Décrivez-la en quelques mots"
                )}
              </label>
              <textarea
                id="details"
                name="details"
                rows={type === "commande" || object ? 3 : 5}
                defaultValue={initialDetails}
                placeholder={object ? "Un logo, une autre taille, une date à respecter, plusieurs prénoms…" : placeholders[type]}
                aria-invalid={!!e.details}
                aria-describedby={e.details ? "details-err" : tips[type] && !object ? "details-tips" : undefined}
                className={`${field} resize-y`}
              />
              <FieldError id="details-err" msg={e.details} />
              {tips[type] && !object && (
                <ul id="details-tips" className="mt-3 flex flex-wrap gap-2" aria-label="Ce qui nous aide">
                  {tips[type]!.map((t) => (
                    <li key={t} className="rounded-full bg-panel px-3.5 py-1.5 text-[15px] text-muted">
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {isQuote && (
              <div>
                <span className={label}>
                  Fichiers ou photos {optional}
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
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-3xl border-2 border-dashed px-4 py-9 text-center transition-colors hover:border-fg ${dragging ? "border-accent bg-accent/[0.06]" : "border-line-strong"}`}
                >
                  <Paperclip className="mb-1 size-6 text-muted" strokeWidth={1.8} aria-hidden />
                  <span className="rond font-semibold">Choisir ou glisser ici</span>
                  <span className="text-[15px] text-muted">Photo, STL, 3MF, OBJ, STEP ou PDF · jusqu&apos;à 50 Mo par fichier</span>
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
                  <ul className="mt-3 space-y-2">
                    {files.map((f, i) => (
                      <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-2xl bg-panel py-2 pl-4 pr-2 text-[16px]">
                        <span className="min-w-0 flex-1 truncate">{f.name}</span>
                        <span className="shrink-0 text-[15px] tabular-nums text-muted">{kb(f.size)}</span>
                        <button
                          type="button"
                          onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))}
                          aria-label={`Retirer ${f.name}`}
                          className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-line hover:text-fg"
                        >
                          <X size={18} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {progress !== null && (
                  <div className="mt-3" role="status">
                    <div className="h-1.5 overflow-hidden rounded-full bg-fg/10">
                      <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                    </div>
                    <p className="mt-1.5 text-[15px] tabular-nums text-muted">Envoi des fichiers… {Math.round(progress * 100)} %</p>
                  </div>
                )}
                <FieldError id="files-err" msg={filesMsg} />
              </div>
            )}

            <Quantity />
          </Step>

          <Step title="Vos coordonnées">
            <ClientChoice pro={pro} onChange={setPro} />
            {pro && <CompanyFields initial={company} errors={e} field={field} label={label} />}
            {!(editContact || e.name || e.email) ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-panel px-5 py-4">
                <input type="hidden" name="name" value={user!.name} />
                <input type="hidden" name="email" value={user!.email} />
                <p className="min-w-0">
                  <span className="rond font-semibold">{user!.name}</span>
                  <span className="block truncate text-muted">{user!.email}</span>
                </p>
                <button type="button" onClick={() => setEditContact(true)} className="rond shrink-0 font-semibold text-accent underline-offset-4 hover:underline">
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
                Téléphone {optional}
              </label>
              <input id="phone" name="phone" type="tel" autoComplete="tel" className={field} />
            </div>
          </Step>

          <Step title="Comment la recevoir">
            <div role="radiogroup" aria-label="Réception" className="grid grid-cols-2 gap-3">
              {(
                [
                  ["livraison", "Livraison", "À votre adresse"],
                  ["retrait", "Retrait", "En main propre"],
                ] as const
              ).map(([id, title, sub]) => (
                <label
                  key={id}
                  className={choice}
                >
                  <input type="radio" name="delivery" value={id} checked={delivery === id} onChange={() => setDelivery(id)} className="sr-only" />
                  <span className="rond block font-semibold">{title}</span>
                  <span className="mt-0.5 block text-[15px] text-muted">{sub}</span>
                </label>
              ))}
            </div>
            {delivery === "livraison" && (
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-4">
                <div className="col-span-2">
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

          <div className="space-y-4">
            {state.message && (
              <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-red-800">
                {state.message}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || Boolean(object && !ready)}
              className={`${mainBtn} h-15 w-full text-[18px]`}
            >
              {busy && <LoaderCircle size={18} className="animate-spin" aria-hidden />}
              {progress !== null ? "Envoi des fichiers…" : pending ? "Envoi…" : isQuote ? "Demander mon devis gratuit" : "Envoyer la commande"}
            </button>
            <p className="text-center text-muted">{isQuote ? "Gratuit et sans engagement, réponse sous 48 heures." : "On vous confirme la commande sous 48 heures."}</p>
            <p className="mx-auto max-w-lg text-center text-[15px] leading-relaxed text-muted">
              Vos informations et vos fichiers ne servent qu&apos;à traiter votre demande. Voir notre{" "}
              <Link href="/confidentialite" className="underline underline-offset-3 hover:text-fg">politique de confidentialité</Link> et nos{" "}
              <Link href="/cgv" className="underline underline-offset-3 hover:text-fg">conditions de vente</Link>.
            </p>
          </div>
        </>
      )}
    </form>
  );
}
