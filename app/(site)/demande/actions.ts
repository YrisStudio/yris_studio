"use server";

import { emailEnabled, escapeHtml, notifyOwner, sendRequestConfirmation } from "@/lib/email";
import { ORDER_FILES_BUCKET, storageNames, storeOrderFiles } from "@/lib/order-files";
import { checkValues, PERSO_QUOTE, persoById, persoMainText, persoSummary } from "@/lib/perso";
import { getProducts } from "@/lib/products";
import { MAX_FILE_BYTES, MAX_FILES_BYTES, MAX_FILES_COUNT, formatPrice, orderRef, readCompany, requestTypes, type RequestType } from "@/lib/site";
import { authEnabled, createClient, getUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export type RequestState = {
  status: "idle" | "success" | "error";
  message?: string;
  // La demande a été enregistrée dans le compte du client.
  saved?: boolean;
  errors?: Partial<Record<"name" | "email" | "details" | "files" | "address" | "company" | "siret" | "vat", string>>;
};

const ALLOWED_EXT = /\.(stl|3mf|obj|step|stp|jpe?g|png|heic|webp|pdf)$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const directUpload = () => authEnabled && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

export type UploadPlan = { id: string; uploads: { name: string; url: string }[] } | { error: string } | null;

// Gros fichiers : le navigateur les envoie directement au stockage, sans passer par le serveur
// (limité à 4,5 Mo par requête). On fournit un lien signé par fichier, valable 2 heures, rangé
// sous l'identifiant de la future demande. null : pas de stockage (en local), envoi classique.
export async function prepareUpload(files: { name: string; size: number }[]): Promise<UploadPlan> {
  if (!directUpload()) return null;
  const list = Array.isArray(files) ? files.slice(0, MAX_FILES_COUNT + 1) : [];
  if (!list.length) return { error: "Aucun fichier." };
  if (list.length > MAX_FILES_COUNT) return { error: `${MAX_FILES_COUNT} fichiers au maximum.` };
  if (list.some((f) => typeof f?.name !== "string" || !ALLOWED_EXT.test(f.name)))
    return { error: "Formats acceptés : STL, 3MF, OBJ, STEP, photos (JPG, PNG, HEIC, WebP) et PDF." };
  if (list.some((f) => !(f.size > 0) || f.size > MAX_FILE_BYTES)) return { error: "Chaque fichier doit faire moins de 50 Mo." };

  const id = crypto.randomUUID();
  const names = storageNames(list);
  const storage = createServiceClient().storage.from(ORDER_FILES_BUCKET);
  const signed = await Promise.all(names.map((n) => storage.createSignedUploadUrl(`${id}/${n}`)));
  if (signed.some((s) => s.error || !s.data)) {
    console.error("Demande : liens d'envoi impossibles", signed.find((s) => s.error)?.error?.message);
    return { error: "L'envoi des fichiers n'a pas pu démarrer. Réessayez dans un instant." };
  }
  return { id, uploads: names.map((name, i) => ({ name, url: signed[i].data!.signedUrl })) };
}

// Fichiers réellement déposés pour cette demande (on ne croit pas la liste envoyée par le navigateur).
async function uploadedFiles(id: string) {
  if (!UUID_RE.test(id) || !directUpload()) return [];
  const { data } = await createServiceClient().storage.from(ORDER_FILES_BUCKET).list(id, { limit: MAX_FILES_COUNT });
  return (data ?? []).filter((f) => f.id && ALLOWED_EXT.test(f.name)).map((f) => f.name);
}


export async function sendRequest(_prev: RequestState, formData: FormData): Promise<RequestState> {
  // Champ piège invisible : un humain le laisse vide, un robot le remplit.
  if (String(formData.get("site_web") ?? "")) return { status: "success" };

  const get = (k: string) => String(formData.get(k) ?? "").trim();
  const type = (requestTypes.find((t) => t.id === get("type"))?.id ?? "sur-mesure") as RequestType;
  const name = get("name");
  const email = get("email");
  const phone = get("phone");
  const quantity = Math.min(Math.max(parseInt(get("quantity")) || 1, 1), 1000);
  // Objet réglé sur le site : revérifié ici, puis rangé dans la commande pour la fiche d'impression.
  const object = PERSO_QUOTE && type !== "commande" ? persoById(get("objet")) : undefined;
  let opts = null;
  if (object) {
    try {
      opts = checkValues(object, JSON.parse(get("reglages")));
    } catch {
      // Réglages illisibles : même message qu'un réglage manquant.
    }
    if (!opts) return { status: "error", message: "Un réglage de l'objet manque. Touchez « Compléter l'objet », puis renvoyez votre demande." };
  }
  const main = object && opts ? persoMainText(object, opts) : "";
  const objectName = object ? (main ? `${object.name} « ${main} »` : object.name) : null;
  const note = get("details");
  const details = object && opts ? [`${object.name} ${persoSummary(object, opts)}`, note && `Précisions du client : ${note}`].filter(Boolean).join("\n\n") : note;
  const product = (await getProducts()).find((p) => p.slug === get("article") && p.priceCents !== null);
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  // Fichiers déjà envoyés directement au stockage (voir prepareUpload).
  const uploadId = get("upload_id");
  const uploaded = uploadId ? await uploadedFiles(uploadId) : [];
  const delivery = get("delivery") === "retrait" ? "retrait" : "livraison";
  const address = delivery === "livraison" ? get("address").slice(0, 200) : "";
  const postalCode = delivery === "livraison" ? get("postal_code").slice(0, 12) : "";
  const city = delivery === "livraison" ? get("city").slice(0, 100) : "";

  // Client professionnel : la société figure sur le devis et la facture.
  const pro = get("client") === "entreprise";
  const biz = pro ? readCompany(get) : null;

  const errors: RequestState["errors"] = { ...biz?.errors };
  if (name.length < 2 || name.length > 100) errors.name = "Indiquez votre nom.";
  if (!EMAIL_RE.test(email) || email.length > 200) errors.email = "Cette adresse email ne semble pas valide.";
  if (type !== "commande" && (details.length < 10 || details.length > 5000))
    errors.details = "Décrivez la pièce ou le projet en quelques phrases (10 caractères minimum).";
  if (delivery === "livraison" && (address.length < 5 || !postalCode || city.length < 2))
    errors.address = "Indiquez l'adresse complète (rue, code postal et ville), ou choisissez le retrait.";
  if (files.some((f) => !ALLOWED_EXT.test(f.name)))
    errors.files = "Formats acceptés : STL, 3MF, OBJ, STEP, photos (JPG, PNG, HEIC, WebP) et PDF.";
  else if (files.reduce((n, f) => n + f.size, 0) > MAX_FILES_BYTES)
    errors.files = "Les fichiers dépassent 4 Mo au total. Envoyez-les plutôt par email après votre demande.";
  if (Object.keys(errors).length) return { status: "error", errors };

  const user = await getUser();
  if (type === "commande") {
    if (authEnabled && !user) return { status: "error", message: "Connectez-vous pour passer commande." };
    if (!product || product.priceCents === null)
      return { status: "error", message: "Cet article est sur devis : choisissez « Sur mesure »." };
  }
  const estimatedCents = type === "commande" && product?.priceCents ? product.priceCents * quantity : null;

  const orderId = uploaded.length ? uploadId : crypto.randomUUID();
  const fileNames = uploaded.length ? uploaded : storageNames(files);
  const typeLabel = requestTypes.find((t) => t.id === type)!.title;
  const where = delivery === "retrait" ? "Retrait en main propre" : `Livraison : ${address}, ${postalCode} ${city}`;

  // 1. On enregistre toutes les demandes (rattachées au compte du client s'il est connecté).
  let saved = false;
  if (authEnabled) {
    const supabase = await createClient();
    const { error } = await supabase.from("orders").insert({
      id: orderId,
      user_id: user?.id ?? null,
      customer_name: name,
      customer_email: email,
      customer_company: biz?.line || null,
      phone: phone || null,
      delivery,
      address: address || null,
      postal_code: postalCode || null,
      city: city || null,
      kind: type,
      product_slug: type === "commande" ? product?.slug : null,
      product_name: type === "commande" ? product?.name : objectName,
      ...(object && opts ? { items: [{ slug: object.slug, name: objectName, color: "", qty: quantity, unit_cents: 0, opts }] } : {}),
      quantity,
      details: details || null,
      files: fileNames,
      estimated_cents: estimatedCents,
    });
    if (error) console.error("Demande : enregistrement impossible", error.message);
    saved = !error;
    // Les fichiers sont gardés pour l'aperçu 3D du gestionnaire (en plus de l'email).
    if (saved) await storeOrderFiles(orderId, files, fileNames);
  }

  // 2. On vous envoie la demande par email, avec les fichiers joints.
  const article = type === "commande" && product ? product.name : objectName;
  const emailed = await notifyOwner({
    subject: `${biz ? "[Pro] " : ""}${typeLabel} ${saved ? orderRef(orderId) : ""} : ${article ?? name}`,
    replyTo: email,
    body: details,
    files,
    rows: [
      ["Type", typeLabel],
      ...(saved ? ([["Référence", orderRef(orderId)]] as [string, string][]) : []),
      ["Client", biz ? `Entreprise : ${biz.line}` : "Particulier"],
      ["Nom", name],
      ["Email", email],
      ["Téléphone", phone || "non précisé"],
      ["Réception", where],
      ...(article ? ([["Article", article]] as [string, string][]) : []),
      ["Quantité", String(quantity)],
      ...(estimatedCents ? ([["Total estimé", formatPrice(estimatedCents)]] as [string, string][]) : []),
      [
        "Fichiers",
        uploaded.length
          ? `${uploaded.join(", ")} (à télécharger dans le gestionnaire)`
          : files.length
            ? files.map((f) => f.name).join(", ")
            : "aucun",
      ],
    ],
  });

  if (!saved && !emailed) {
    return { status: "error", message: "La demande n'a pas pu partir. Réessayez, ou écrivez-nous directement par email." };
  }

  // 3. Confirmation au client, avec sa référence (seulement si la demande est bien enregistrée).
  if (saved && emailEnabled()) {
    const summary = [
      article ? `${article} × ${quantity}` : details.slice(0, 160) + (details.length > 160 ? "…" : ""),
      estimatedCents ? `Total estimé : ${formatPrice(estimatedCents)}` : null,
      where,
    ]
      .filter(Boolean)
      .map((l) => escapeHtml(l!))
      .join("<br>");
    await sendRequestConfirmation({ orderId, to: email, name, kindLabel: typeLabel, summary, hasAccount: Boolean(user) });
  }

  return { status: "success", saved: saved && Boolean(user) };
}
