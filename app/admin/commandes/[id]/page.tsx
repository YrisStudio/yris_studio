import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, Download, Mail, MapPin, Phone } from "lucide-react";
import AddToQueue from "./AddToQueue";
import AssignSelect from "./AssignSelect";
import OrderFiles from "./OrderFiles";
import PrintSheet from "./PrintSheet";
import { FinishedPhotos, InvoiceBox, RefundBox } from "./OrderExtras";
import MetaForm from "./MetaForm";
import NoteForm from "./NoteForm";
import PriceForm from "./PriceForm";
import QuoteBuilder from "./QuoteBuilder";
import ShipForm, { TrackingLine } from "./ShipForm";
import StepButton from "./StepButton";
import { getAssignees, requireAdmin } from "@/lib/admin";
import { clientKey } from "@/lib/clients";
import { getClientRecord } from "@/lib/clients-server";
import { formatHours } from "@/lib/atelier";
import { getOrderJobs } from "@/lib/atelier-server";
import { statusCopy } from "@/lib/email";
import { getOrderFiles } from "@/lib/order-files";
import { getOrder, getOrderEvents, isLate } from "@/lib/orders";
import { eventLabel, kindLabel } from "@/lib/orders-meta";
import { persoBySlug } from "@/lib/perso";
import { getComm, getTariffs } from "@/lib/settings";
import { formatPrice, orderRef } from "@/lib/site";
import { looksAbroad, stepOf, type Step } from "@/lib/steps";
import { realisationUrl } from "@/lib/storage";

export const metadata = { title: "Commande" };

const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <h2 className="mb-3 text-[15px] font-medium">{title}</h2>
      {children}
    </section>
  );
}

// Le reste, rangé : une ligne à ouvrir, avec ce qu'on y trouve.
function Fold({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <details className="group border-t border-line first:border-t-0">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 hover:bg-fg/[0.03] sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px]">{title}</span>
          <span className="block text-[12.5px] text-muted">{hint}</span>
        </span>
        <ChevronDown size={17} className="shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-5 pt-1 sm:px-5">{children}</div>
    </details>
  );
}

const next: Record<Step, { title: string; text: string }> = {
  prix: { title: "Donne ton prix", text: "Le client attend de savoir combien ça coûte." },
  attente: { title: "Attends la réponse du client", text: "Il répond directement à l'email. Attends son accord et son paiement avant d'imprimer." },
  lancer: { title: "Lance l'impression", text: "Le client a déjà payé en ligne : tu peux y aller." },
  impression: { title: "Imprime la pièce", text: "Quand elle est finie et vérifiée, appuie sur le bouton." },
  envoi: { title: "Envoie le colis", text: "Fais ces trois choses dans l'ordre." },
  fini: { title: "C'est terminé", text: "Tu n'as plus rien à faire sur cette commande." },
  annulee: { title: "Commande annulée", text: "Tu n'as plus rien à faire ici." },
};
const position: Record<Step, number> = { prix: 0, attente: 1, lancer: 2, impression: 2, envoi: 3, fini: 4, annulee: -1 };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();
  const email = order.customer_email?.trim().toLowerCase() ?? null;
  const [events, tariffs, jobs, client, people, files, comm] = await Promise.all([
    getOrderEvents(id),
    getTariffs(),
    getOrderJobs(id),
    email ? getClientRecord(email) : Promise.resolve(null),
    getAssignees(),
    getOrderFiles(order.id, order.files),
    getComm(),
  ]);
  const proDiscount = client?.is_pro ? Number(client.pro_discount_pct) : 0;
  const amount = order.final_cents ?? order.estimated_cents;
  const price = amount !== null ? formatPrice(amount) : null;
  const step = stepOf(order);
  const at = position[step];
  const delivery = order.delivery === "livraison";
  const abroad = looksAbroad(order);
  const hasPerso = Boolean(order.items?.some((i) => persoBySlug(i.slug)));
  const first = order.customer_name?.trim().split(/\s+/)[0] || "à vous";
  const paidOnline = order.payment === "payée";
  const todo = step === "prix" && order.final_cents !== null ? { title: "Envoie ton prix", text: "Il est déjà rempli. Vérifie-le, puis envoie-le au client." } : next[step];

  // Les mêmes textes que les vrais emails (Paramètres → Emails, sinon ceux d'origine).
  const mail = (status: string) => {
    const t = comm.templates[status];
    return t?.title && t.message ? t : statusCopy[status];
  };
  const who = { id: order.id, to: order.customer_email, first };

  // Prix déjà saisi : on sépare la livraison quand on la connaît.
  const shipLine = order.lines?.find((l) => l.label === "Livraison");
  const knownShipping = shipLine ? shipLine.unit_cents * shipLine.qty : null;
  const priceForm = (canSend: boolean) => (
    <PriceForm
      key={`${amount}-${knownShipping}`}
      {...who}
      piece={amount === null ? null : amount - (knownShipping ?? 0)}
      shipping={knownShipping ?? (amount === null && delivery && !abroad ? tariffs.shippingCents : null)}
      delivery={delivery}
      abroad={abroad}
      canSend={canSend}
      mail={mail("devis envoyé")}
    />
  );

  const start = (
    <StepButton
      {...who}
      status="en impression"
      label={step === "attente" ? "Il a dit oui et il a payé" : "Je lance l'impression"}
      title={step === "attente" ? "Il a dit oui, et l'argent est arrivé ?" : "Lancer l'impression ?"}
      mail={mail("en impression")}
      price={price}
      confirmLabel="Oui, on imprime"
    />
  );

  return (
    <div className="mx-auto max-w-[960px]">
      <Link href="/admin/commandes" className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-[14px] text-muted hover:text-fg">
        <ArrowLeft size={15} aria-hidden /> Toutes les commandes
      </Link>

      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold leading-tight tracking-tight sm:text-[26px]">{(order.product_name ?? "Demande sur mesure").replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»")}</h1>
          <p className="mt-1 text-[14px] text-muted">
            {order.customer_name ?? "Client"} · reçue le {dateTime.format(new Date(order.created_at))}
          </p>
          <p className="mt-2 flex flex-wrap gap-1.5 text-[12.5px]">
            <span className="rounded-md bg-fg/10 px-2 py-0.5 font-mono text-muted">{orderRef(order.id)}</span>
            {order.quantity > 1 && <span className="rounded-md bg-fg/10 px-2 py-0.5">× {order.quantity}</span>}
            {order.priority === "urgente" && <span className="rounded-md bg-red-400/15 px-2 py-0.5 text-red-300">Urgent</span>}
            {isLate(order) && <span className="rounded-md bg-red-400/15 px-2 py-0.5 text-red-300">En retard</span>}
            {paidOnline && <span className="rounded-md bg-accent/15 px-2 py-0.5 text-accent">Payée en ligne</span>}
          </p>
        </div>
        <p className="shrink-0 whitespace-nowrap font-mono text-[20px] sm:text-[24px]">{price ?? <span className="text-[14px] text-muted">Pas de prix</span>}</p>
      </header>

      {/* Où on en est */}
      {at >= 0 && (
        <ol className="mt-5 grid grid-cols-4 gap-1.5" aria-label="Étapes de la commande">
          {["Prix", "Réponse", "Impression", delivery ? "Envoi" : "Remise"].map((l, i) => (
            <li key={l} aria-current={i === at ? "step" : undefined}>
              <span className={`block h-1.5 rounded-full ${i <= at ? "bg-accent" : "bg-fg/10"} ${i === at ? "opacity-60" : ""}`} />
              <span className={`mt-1.5 flex items-center gap-1 text-[12.5px] ${i === at ? "font-medium text-fg" : "text-muted"}`}>
                {i < at && <Check size={13} className="text-accent" aria-label="fait" />}
                {l}
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* La seule chose à faire maintenant */}
      <section aria-label="À faire maintenant" className={`mt-5 rounded-2xl border p-4 sm:p-6 ${step === "fini" || step === "annulee" ? "border-line bg-panel" : "border-accent/40 bg-accent/[0.05]"}`}>
        {step !== "fini" && step !== "annulee" && <p className="text-[12.5px] font-medium text-accent">{step === "attente" ? "On attend" : "À faire maintenant"}</p>}
        <h2 className="mt-0.5 text-[20px] font-semibold">{todo.title}</h2>
        <p className="mb-4 mt-1 text-[14.5px] text-fg/75">{todo.text}</p>

        {step === "prix" && priceForm(true)}
        {(step === "attente" || step === "lancer") && start}
        {step === "impression" && (
          <StepButton
            {...who}
            status="terminée"
            label="La pièce est prête"
            title="La pièce est finie et vérifiée ?"
            facts={order.invoice_number ? [] : ["La facture reçoit son numéro définitif."]}
            mail={mail("terminée")}
            price={price}
            confirmLabel="Oui, elle est prête"
          />
        )}
        {step === "envoi" && <ShipForm {...who} carrier={order.carrier} tracking={order.tracking_number} abroad={abroad} />}
        {step === "fini" && <TrackingLine carrier={order.carrier} tracking={order.tracking_number} shippedAt={order.shipped_at} />}
        {step === "annulee" && (
          <StepButton {...who} status="reçue" look="quiet" label="Rouvrir la commande" title="Rouvrir cette commande ?" facts={["Elle revient au début."]} mail={null} confirmLabel="Oui, rouvrir" />
        )}

        {step === "attente" && !paidOnline && (
          <details className="mt-3">
            <summary className="flex min-h-11 cursor-pointer items-center justify-center text-[14px] text-muted hover:text-fg">Changer le prix</summary>
            <div className="mt-3 border-t border-line pt-4">{priceForm(true)}</div>
          </details>
        )}
      </section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <Card title={hasPerso ? "Ce qu'il faut imprimer" : "Ce que le client demande"}>
            {hasPerso && order.items ? (
              <PrintSheet items={order.items} />
            ) : (
              <>
                {order.details ? <p className="whitespace-pre-line text-[14.5px] leading-relaxed">{order.details}</p> : <p className="text-[14px] text-muted">Pas de détail.</p>}
                <p className="mt-3 text-[13px] text-muted">
                  {kindLabel[order.kind] ?? order.kind} · quantité {order.quantity}
                  {order.material && ` · ${order.material}`}
                </p>
              </>
            )}
            {files.length > 0 && <OrderFiles files={files} />}
          </Card>
        </div>

        <Card title="Le client">
          {email ? (
            <Link href={`/admin/clients/${clientKey(email)}`} className="text-[15px] font-medium hover:text-accent">
              {order.customer_name ?? "Client"} →
            </Link>
          ) : (
            <p className="text-[15px] font-medium">{order.customer_name ?? "Client"}</p>
          )}
          {order.customer_company && <p className="text-[13.5px] text-muted">{order.customer_company}</p>}
          {client?.is_pro && <p className="mt-1 text-[13px] text-sky-300">Client pro{proDiscount ? `, remise ${proDiscount} %` : ""}</p>}
          <ul className="mt-2 text-[14px]">
            {order.customer_email && (
              <li>
                <Link href={`/admin/boite?${new URLSearchParams({ v: "nouveau", a: order.customer_email, o: `Votre commande ${orderRef(order.id)}` })}`} className="flex min-h-10 items-center gap-2.5 hover:text-accent">
                  <Mail size={15} className="shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0 break-all">{order.customer_email}</span>
                </Link>
              </li>
            )}
            {order.phone && (
              <li>
                <a href={`tel:${order.phone.replace(/\s/g, "")}`} className="flex min-h-10 items-center gap-2.5 hover:text-accent">
                  <Phone size={15} className="shrink-0 text-muted" aria-hidden /> {order.phone}
                </a>
              </li>
            )}
            <li className="flex items-start gap-2.5 py-2">
              <MapPin size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden />
              <span>
                {delivery ? "À livrer" : order.delivery === "retrait" ? "Vient chercher à l'atelier" : "Livraison ou retrait : à voir avec le client"}
                {order.address && <span className="block">{order.address}</span>}
                {(order.postal_code || order.city) && <span className="block">{[order.postal_code, order.city].filter(Boolean).join(" ")}</span>}
              </span>
            </li>
          </ul>
        </Card>
      </div>

      {/* Tout le reste, fermé par défaut */}
      <h2 className="mb-2 mt-7 text-[15px] font-medium">Si tu en as besoin</h2>
      <div className="overflow-hidden rounded-2xl border border-line bg-panel">
        <Fold title="Photos de la pièce finie" hint="Le client les reçoit quand tu dis que la pièce est prête.">
          <FinishedPhotos id={order.id} photos={order.photos.map((path) => ({ path, url: realisationUrl(path) }))} />
        </Fold>
        <Fold title="Notes et historique" hint="Ce qui s'est passé, et tes notes. Le client ne les voit pas.">
          <NoteForm id={order.id} />
            <ol className="mt-4 space-y-3 border-l border-line pl-4">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span
                    className={`absolute -left-[21px] top-1.5 size-2 rounded-full ${
                      e.kind === "note" ? "bg-amber-400" : e.kind === "devis" ? "bg-sky-400" : e.kind === "email" ? "bg-accent" : "bg-fg/40"
                    }`}
                    aria-hidden
                  />
                  <p className="text-[11.5px] text-muted">
                    <span className="font-medium text-fg/80">{eventLabel[e.kind]}</span> · {dateTime.format(new Date(e.created_at))}
                    {e.author_email && ` · ${e.author_email.split("@")[0]}`}
                  </p>
                  <p className="whitespace-pre-line text-[13px]">{e.body}</p>
                </li>
              ))}
              {!events.some((e) => e.kind === "creation") && (
                <li className="relative">
                  <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-fg/40" aria-hidden />
                  <p className="text-[11.5px] text-muted">
                    <span className="font-medium text-fg/80">{eventLabel.creation}</span> · {dateTime.format(new Date(order.created_at))}
                  </p>
                  <p className="text-[13px]">Demande envoyée depuis le site.</p>
                </li>
              )}
            </ol>
            {order.admin_note && (
              <p className="mt-4 rounded-md border border-line bg-bg/50 p-3 text-[12.5px] text-muted">
                <span className="font-medium text-fg/80">Ancienne note :</span> {order.admin_note}
              </p>
            )}
        </Fold>
        <Fold title="Facture" hint={order.invoice_number ? `Numéro ${order.invoice_number}` : "Elle se crée toute seule quand la pièce est prête."}>
          <InvoiceBox id={order.id} number={order.invoice_number} date={order.invoice_date} canIssue={amount !== null} />
        </Fold>
        {paidOnline && (
          <Fold title="Paiement et remboursement" hint="Rendre tout ou une partie de l'argent.">
              <RefundBox id={order.id} paidCents={order.final_cents ?? order.estimated_cents ?? 0} refundedCents={order.refunded_cents ?? 0} />
              {order.promo_code && (
                <p className="mt-2 text-[12px] text-muted">
                  Code promo <span className="font-mono text-fg">{order.promo_code}</span>
                  {order.discount_cents ? ` · −${formatPrice(order.discount_cents)}` : ""}
                </p>
              )}
          </Fold>
        )}
        {!paidOnline && (step === "impression" || step === "envoi" || step === "fini") && (
          <Fold title="Changer le prix" hint="Le client n'est pas prévenu.">
            {priceForm(false)}
          </Fold>
        )}
        {delivery && step === "fini" && (
          <Fold title="Corriger l'envoi" hint="Changer le numéro de suivi. Le client reçoit le nouveau par email.">
            <ShipForm {...who} carrier={order.carrier} tracking={order.tracking_number} abroad={abroad} />
          </Fold>
        )}
        {!paidOnline && (
          <Fold title="Calculer un prix" hint="D'après les grammes et les heures de Bambu Studio.">
            {order.lines?.length ? (
              <Link href={`/imprimer/devis/${order.id}`} className="mb-3 inline-flex items-center gap-1.5 text-[13.5px] text-muted hover:text-fg">
                <Download size={14} aria-hidden /> Devis en PDF
              </Link>
            ) : null}
            <QuoteBuilder
              id={order.id}
              tariffs={tariffs}
              initial={{
                label: order.product_name ?? order.quote_inputs?.label ?? "",
                material: order.quote_inputs?.material ?? (order.material as never) ?? "PLA",
                quantity: order.quote_inputs?.quantity ?? order.quantity,
                grams: order.quote_inputs?.grams ?? 0,
                hours: order.quote_inputs?.hours ?? 0,
                finishingMinutes: order.quote_inputs?.finishingMinutes ?? 15,
                delivery: order.quote_inputs?.delivery ?? order.delivery === "livraison",
                discountPct: order.quote_inputs?.discountPct ?? proDiscount,
              }}
              savedLines={order.lines}
              status={order.status}
            />
          </Fold>
        )}
        <Fold title="File d'impression" hint="Pour organiser plusieurs impressions dans l'atelier.">
            {jobs.length > 0 && (
              <ul className="mb-3 divide-y divide-line rounded-md border border-line">
                {jobs.map((j) => (
                  <li key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-[13px]">
                    <span className="min-w-0 flex-1 truncate">{j.title}</span>
                    <span className="font-mono text-[11.5px] text-muted">{formatHours(Number(j.hours) * j.quantity)}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] ${
                        j.status === "en cours"
                          ? "bg-amber-400/15 text-amber-300"
                          : j.status === "terminé"
                            ? "bg-accent/15 text-accent"
                            : j.status === "raté"
                              ? "bg-red-400/15 text-red-300"
                              : "bg-fg/10 text-muted"
                      }`}
                    >
                      {j.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <AddToQueue id={order.id} ready={Boolean(order.quote_inputs?.hours)} />
        </Fold>
        <Fold title="Urgence, date et responsable" hint="Pour t'organiser. Le client ne reçoit rien.">
          <div className="mb-4">
            <AssignSelect id={order.id} value={order.assigned_to} people={people} />
          </div>
          <MetaForm id={order.id} priority={order.priority ?? "normale"} dueDate={order.due_date} />
        </Fold>
      </div>

      {step !== "annulee" && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4">
          {order.status !== "reçue" && (
            <StepButton
              {...who}
              look="quiet"
              tellByDefault={false}
              status={order.status === "terminée" ? "en impression" : order.status === "en impression" && !paidOnline ? "devis envoyé" : "reçue"}
              label="Je me suis trompé, revenir en arrière"
              title="Revenir à l'étape d'avant ?"
              mail={null}
              confirmLabel="Oui, revenir"
            />
          )}
          {order.status !== "terminée" && (
            <StepButton
              {...who}
              look="danger"
              status="annulée"
              label="Annuler la commande"
              title="Annuler cette commande ?"
              facts={paidOnline ? ["L'argent n'est pas rendu tout seul : fais-le dans « Paiement et remboursement »."] : []}
              mail={mail("annulée")}
              confirmLabel="Oui, annuler"
            />
          )}
        </div>
      )}
    </div>
  );
}
