"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2, LoaderCircle, Lock } from "lucide-react";
import { checkout, checkPromo, type CheckoutState } from "./actions";
import { CategoryGlyph } from "@/components/Art";
import { cartLine, Stepper } from "@/components/CartDrawer";
import { ClientChoice, CompanyFields } from "@/components/CompanyFields";
import Delivery from "@/components/Delivery";
import { fieldCls as field, labelCls as label, mainBtn, PrimaryLink, quietBtn, SecondaryLink } from "@/components/ui";
import { clearCart, refreshCart, setQty, useCart } from "@/lib/cart";
import { swatch } from "@/lib/colors";
import { useEspace } from "@/lib/espace";
import { persoBySlug, persoPrice, valuesKey } from "@/lib/perso";
import { formatPrice, type Category, type CompanyInfo } from "@/lib/site";

type CatalogItem = { slug: string; name: string; priceCents: number; photo: string | null; colors: string[]; category: Category };

const optional = <span className="font-normal text-muted">(facultatif)</span>;
const heading = "titre text-[26px] sm:text-[30px]";

function Err({ msg }: { msg?: string }) {
  return msg ? <p className="mt-1.5 text-[15px] text-red-700">{msg}</p> : null;
}

export default function CartView({
  catalog,
  shippingCents,
  payOnline,
  cancelled,
  user,
  company,
}: {
  company: CompanyInfo | null;
  catalog: CatalogItem[];
  shippingCents: number;
  payOnline: boolean;
  cancelled: boolean;
  user: { name: string; email: string } | null;
}) {
  const cart = useCart();
  useEffect(() => refreshCart(catalog), [catalog]);
  const [state, action, pending] = useActionState<CheckoutState, FormData>(checkout, { status: "idle" });
  const [delivery, setDelivery] = useState<"livraison" | "retrait">("livraison");
  // Commande pour une entreprise : la facture est faite au nom de la société.
  const espace = useEspace();
  const [proChoice, setPro] = useState<boolean | null>(null);
  const pro = proChoice ?? (Boolean(company) || espace === "entreprise");
  const emailRef = useRef<HTMLInputElement>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; label: string; discountCents: number; percent: number | null } | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [checking, startCheck] = useTransition();

  function applyPromo(subtotal: number, email: string) {
    const code = promoInput.trim();
    if (!code) return;
    setPromoMsg(null);
    startCheck(async () => {
      const res = await checkPromo(code, subtotal, email);
      if (!res) {
        setPromo(null);
        setPromoMsg("Ce code n'est pas valable pour ce panier.");
        return;
      }
      const percent = res.label.endsWith("%") ? Number(res.label.replace(/[^\d]/g, "")) : null;
      setPromo({ code: res.code, label: res.label, discountCents: res.discountCents, percent });
    });
  }

  // Commande enregistrée : on vide le panier. Paiement en ligne : direction la page Stripe
  // (le panier n'est vidé qu'une fois revenu sur /panier/merci, au cas où le client renonce).
  useEffect(() => {
    if (state.status === "success") clearCart();
    if (state.status === "redirect" && state.url) window.location.assign(state.url);
  }, [state]);

  if (state.status === "success") {
    return (
      <div role="status" className="py-12 text-center sm:py-20">
        <CheckCircle2 className="mx-auto size-16 text-accent" strokeWidth={1.5} aria-hidden />
        <h1 className="titre mt-5 text-[38px] sm:text-[56px]">Commande envoyée</h1>
        {state.ref && <p className="mt-3 text-muted">Référence {state.ref}</p>}
        <p className="mx-auto mt-3 max-w-md text-muted">
          Merci ! Vous allez recevoir un email de confirmation. On vous envoie le lien de paiement, puis on lance l&apos;impression.
        </p>
        <div className="mt-8">
          <SecondaryLink href="/boutique">Retour à la boutique</SecondaryLink>
        </div>
      </div>
    );
  }

  const lines = cart
    .map((i) => {
      // Objet personnalisé : le prix dépend des choix (suppléments), le détail vient du moteur.
      const perso = persoBySlug(i.slug), product = catalog.find((p) => p.slug === i.slug), shown = cartLine(i);
      return { ...i, ...shown, product, perso, img: i.view?.img ?? product?.photo ?? null, unit: perso && i.opts ? persoPrice(perso, i.opts) : (product?.priceCents ?? 0) };
    })
    .filter((l): l is typeof l & { product: CatalogItem } => Boolean(l.product));
  const subtotal = lines.reduce((n, l) => n + l.qty * l.unit, 0);
  const shipping = delivery === "livraison" ? shippingCents : 0;
  // La réduction affichée suit le panier ; le serveur la recalcule de toute façon au paiement.
  const discount = promo ? Math.min(subtotal, promo.percent !== null ? Math.floor((subtotal * promo.percent) / 100) : promo.discountCents) : 0;

  if (!lines.length) {
    return (
      <div className="py-12 text-center sm:py-20">
        <h1 className="titre text-[38px] sm:text-[56px]">Votre panier est vide</h1>
        <p className="mx-auto mt-4 max-w-md text-[18px] text-muted">Écrivez un prénom, choisissez deux couleurs : le premier objet est prêt en une minute.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <PrimaryLink href="/personnalisation">Commencer à personnaliser</PrimaryLink>
          <SecondaryLink href="/boutique">Voir la boutique</SecondaryLink>
        </div>
      </div>
    );
  }

  const total = subtotal + shipping - discount;
  return (
    <>
      <h1 className="titre text-[42px] sm:text-[60px]">Votre panier</h1>
      {/* Envoi à la main : React viderait les champs après chaque réponse, même en cas d'erreur à corriger. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
        className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-16"
      >
        {cancelled && state.status === "idle" && (
          <p role="status" className="rounded-3xl bg-panel px-5 py-4 lg:col-span-2">
            Paiement annulé : rien n&apos;a été débité. Votre panier est toujours là, vous pouvez réessayer quand vous voulez.
          </p>
        )}
        <input type="hidden" name="items" value={JSON.stringify(lines.map((l) => ({ slug: l.slug, color: l.color, qty: l.qty, opts: l.opts })))} />
        <input type="text" name="site_web" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

        <div>
          <ul className="divide-y divide-line border-y border-line">
            {lines.map((l) => (
              <li key={`${l.slug}-${l.color}-${valuesKey(l.opts)}`} className="flex gap-4 py-5 sm:gap-6">
                <Link href={l.href} tabIndex={-1} aria-hidden className="block size-24 shrink-0 overflow-hidden rounded-3xl bg-panel sm:size-32">
                  {l.img ? (
                    // eslint-disable-next-line @next/next/no-img-element -- photo prise par le site ou photo Supabase Storage
                    <img src={l.img} alt="" className="size-full object-cover" />
                  ) : (
                    <CategoryGlyph category={l.product.category} className="size-full" />
                  )}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <Link href={l.href} className="rond text-[18px] font-semibold leading-snug tracking-[-0.01em] underline-offset-4 hover:underline">
                      {l.product.name}
                    </Link>
                    <p className="shrink-0 tabular-nums">{formatPrice(l.qty * l.unit)}</p>
                  </div>
                  <p className="mt-1 text-[15px] leading-snug text-muted">
                    {l.product.colors.length > 0 && <span className="mr-1.5 inline-block size-3 rounded-full align-[-1px] ring-1 ring-inset ring-black/15" style={{ background: swatch(l.color) }} aria-hidden />}
                    {l.detail || l.color}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-3">
                    <Stepper qty={l.qty} name={l.product.name} onChange={(n) => setQty(l.slug, l.color, n, l.opts)} />
                    <button type="button" onClick={() => setQty(l.slug, l.color, 0, l.opts)} className="text-[15px] text-muted underline-offset-4 hover:text-fg hover:underline">
                      Retirer
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <Err msg={state.errors?.items} />

          <section className="mt-12">
            <h2 className={heading}>Comment le recevoir</h2>
            <div role="radiogroup" aria-label="Réception" className="mt-5 grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["livraison", "Livraison à domicile", formatPrice(shippingCents), "Colis suivi, France métropolitaine"],
                  ["retrait", "Retrait en main propre", "Gratuit", "On vous écrit quand c'est prêt"],
                ] as const
              ).map(([id, title, price, hint]) => (
                <label
                  key={id}
                  className="cursor-pointer rounded-2xl border border-line-strong bg-panel-2 px-5 py-4 transition hover:border-fg has-[:checked]:border-fg has-[:checked]:ring-1 has-[:checked]:ring-fg has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
                >
                  <input type="radio" name="delivery" value={id} checked={delivery === id} onChange={() => setDelivery(id)} className="sr-only" />
                  <span className="flex justify-between gap-3">
                    <span className="rond font-semibold">{title}</span>
                    <span className="tabular-nums">{price}</span>
                  </span>
                  <span className="mt-0.5 block text-[15px] text-muted">{hint}</span>
                </label>
              ))}
            </div>
            {delivery === "livraison" && (
              <div className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-4">
                <div className="col-span-2">
                  <label htmlFor="c-address" className={label}>
                    Adresse
                  </label>
                  <input id="c-address" name="address" required minLength={5} autoComplete="street-address" aria-invalid={Boolean(state.errors?.address)} className={field} />
                </div>
                <div>
                  <label htmlFor="c-zip" className={label}>
                    Code postal
                  </label>
                  <input id="c-zip" name="postal_code" required autoComplete="postal-code" inputMode="numeric" aria-invalid={Boolean(state.errors?.address)} className={field} />
                </div>
                <div>
                  <label htmlFor="c-city" className={label}>
                    Ville
                  </label>
                  <input id="c-city" name="city" required autoComplete="address-level2" aria-invalid={Boolean(state.errors?.address)} className={field} />
                </div>
                <div className="col-span-2 -mt-2 empty:hidden">
                  <Err msg={state.errors?.address} />
                </div>
              </div>
            )}
          </section>

          <section className="mt-12">
            <h2 className={heading}>Vos coordonnées</h2>
            <div className="mt-5 space-y-4">
              <ClientChoice pro={pro} onChange={setPro} />
              {pro && (
                <>
                  <CompanyFields initial={company} errors={state.errors} field={field} label={label} />
                  <p className="text-[15px] text-muted">La facture sera établie au nom de votre entreprise.</p>
                </>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="c-name" className={label}>
                    Nom
                  </label>
                  <input id="c-name" name="name" required autoComplete="name" defaultValue={user?.name} aria-invalid={Boolean(state.errors?.name)} className={field} />
                  <Err msg={state.errors?.name} />
                </div>
                <div>
                  <label htmlFor="c-email" className={label}>
                    Email
                  </label>
                  <input ref={emailRef} id="c-email" name="email" type="email" required autoComplete="email" defaultValue={user?.email} aria-invalid={Boolean(state.errors?.email)} className={field} />
                  <Err msg={state.errors?.email} />
                </div>
              </div>
              <div>
                <label htmlFor="c-phone" className={label}>
                  Téléphone {optional}
                </label>
                <input id="c-phone" name="phone" type="tel" autoComplete="tel" className={field} />
              </div>
              <div>
                <label htmlFor="c-note" className={label}>
                  Un mot pour l&apos;atelier {optional}
                </label>
                <textarea id="c-note" name="note" rows={3} maxLength={2000} placeholder="Une couleur particulière, une date souhaitée…" className={`${field} resize-y`} />
              </div>
            </div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="-mx-5 bg-panel p-6 sm:mx-0 sm:rounded-tile sm:p-8">
            <h2 className={heading}>Récapitulatif</h2>
            <dl className="mt-5 space-y-3">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">
                  {lines.reduce((n, l) => n + l.qty, 0)} article{lines.reduce((n, l) => n + l.qty, 0) > 1 ? "s" : ""}
                </dt>
                <dd className="tabular-nums">{formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{delivery === "livraison" ? "Livraison" : "Retrait"}</dt>
                <dd className="tabular-nums">{shipping ? formatPrice(shipping) : "Gratuit"}</dd>
              </div>
              {promo && discount > 0 && (
                <div className="flex justify-between gap-4 text-accent">
                  <dt>
                    Code {promo.code} ({promo.label})
                  </dt>
                  <dd className="tabular-nums">−{formatPrice(discount)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4 border-t border-line-strong pt-4">
                <dt className="rond font-semibold">Total</dt>
                <dd className="titre text-[30px] tabular-nums">{formatPrice(total)}</dd>
              </div>
            </dl>
            {delivery === "livraison" && (
              <p className="mt-2 text-[15px] text-muted">
                <Delivery before="Livraison estimée " />
              </p>
            )}

            <div className="mt-6">
              <input type="hidden" name="promo" value={promo?.code ?? ""} />
              {promo ? (
                <button type="button" onClick={() => setPromo(null)} className="text-[15px] text-muted underline underline-offset-4 hover:text-fg">
                  Retirer le code {promo.code}
                </button>
              ) : (
                <div className="flex items-center gap-1 rounded-full border border-line-strong bg-bg p-1 transition focus-within:border-fg">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        applyPromo(subtotal, emailRef.current?.value ?? "");
                      }
                    }}
                    placeholder="Code promo"
                    aria-label="Code promo"
                    className="min-w-0 flex-1 bg-transparent px-4 py-2 text-[16px] uppercase outline-none placeholder:normal-case placeholder:text-muted/80"
                  />
                  <button type="button" onClick={() => applyPromo(subtotal, emailRef.current?.value ?? "")} disabled={checking || !promoInput.trim()} className={`${quietBtn} !min-h-10 shrink-0 !px-4 !py-2 !text-[15px]`}>
                    {checking ? <LoaderCircle size={18} className="animate-spin" aria-hidden /> : "Appliquer"}
                  </button>
                </div>
              )}
              {(promoMsg || state.errors?.promo) && <p className="mt-2 text-[15px] text-red-700">{promoMsg ?? state.errors?.promo}</p>}
            </div>

            <label className="mt-6 flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
              <input type="checkbox" name="cgv" required aria-invalid={Boolean(state.errors?.cgv)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent)]" />
              <span>
                J&apos;accepte les{" "}
                <Link href="/cgv" target="_blank" className="underline underline-offset-3 hover:text-accent">
                  conditions générales de vente
                </Link>{" "}
                et j&apos;ai lu la{" "}
                <Link href="/confidentialite" target="_blank" className="underline underline-offset-3 hover:text-accent">
                  politique de confidentialité
                </Link>
                .
              </span>
            </label>
            <Err msg={state.errors?.cgv} />

            <button type="submit" disabled={pending || state.status === "redirect"} className={`${mainBtn} mt-5 h-15 w-full text-[18px]`}>
              {pending || state.status === "redirect" ? <LoaderCircle size={20} className="animate-spin" aria-hidden /> : payOnline && <Lock size={18} aria-hidden />}
              {payOnline ? `Payer ${formatPrice(total)}` : "Commander"}
            </button>
            {state.message && (
              <p role="alert" className="mt-3 text-red-700">
                {state.message}
              </p>
            )}
            <p className="mt-4 text-[15px] leading-relaxed text-muted">
              {payOnline
                ? "Carte bancaire, Apple Pay ou Google Pay, sur la page sécurisée de Stripe. Vous recevez la confirmation par email, puis on lance l'impression."
                : "Aucun paiement maintenant : on confirme votre commande par email et on vous envoie le lien de paiement avant de lancer l'impression."}
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">Un défaut à l&apos;arrivée ? On réimprime la pièce, sans frais.</p>
          </div>
        </aside>
      </form>
    </>
  );
}
