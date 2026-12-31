import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/(site)/connexion/actions";
import { ProductCard } from "@/components/sections";
import { Container, mainBtn, PrimaryLink, quietBtn, TextLink } from "@/components/ui";
import { getFavoriteSlugs } from "@/lib/favorites";
import { isAdmin } from "@/lib/admin";
import { getProducts } from "@/lib/products";
import { getReferralCode, REFERRAL_PERCENT, REFERRAL_REWARD_CENTS } from "@/lib/promo";
import { carrierTrackingUrl } from "@/lib/shipping";
import { formatPrice, orderRef, requestTypes } from "@/lib/site";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Mon compte",
  robots: { index: false },
};

type Order = {
  id: string;
  kind: string;
  product_name: string | null;
  quantity: number;
  details: string | null;
  estimated_cents: number | null;
  final_cents: number | null;
  status: string;
  created_at: string;
  carrier: string | null;
  tracking_number: string | null;
};

// Étapes de suivi d'une commande, dans l'ordre. Un achat en boutique ne passe pas par le devis.
const steps = ["reçue", "devis envoyé", "en impression", "terminée"];

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

function Tracker({ status, shop }: { status: string; shop: boolean }) {
  if (status === "annulée") return <p className="rond font-semibold text-red-700">Annulée</p>;
  const list = shop && status !== "devis envoyé" ? steps.filter((s) => s !== "devis envoyé") : steps;
  const at = Math.max(0, list.indexOf(status));
  return (
    <div>
      <p className="rond font-semibold first-letter:uppercase">{status}</p>
      <div className="mt-2 grid auto-cols-fr grid-flow-col gap-1.5" role="img" aria-label={`Étape ${at + 1} sur ${list.length}`}>
        {list.map((s, i) => (
          <span key={s} className={`h-1.5 rounded-full ${i <= at ? "bg-accent" : "bg-line-strong"}`} />
        ))}
      </div>
    </div>
  );
}

export default async function ComptePage() {
  const user = await getUser();
  if (!user) redirect("/connexion?next=/compte");

  const supabase = await createClient();
  const [{ data }, favoriteSlugs] = await Promise.all([
    supabase
      .from("orders")
      .select("id, kind, product_name, quantity, details, estimated_cents, final_cents, status, created_at, carrier, tracking_number")
      // Un admin peut lire toutes les commandes : ici on ne veut que les siennes.
      .eq("user_id", user.id)
      .or("payment.is.null,payment.eq.payée")
      .order("created_at", { ascending: false })
      .limit(50),
    getFavoriteSlugs(),
  ]);
  const admin = await isAdmin();
  const orders = (data ?? []) as Order[];
  const favorites = (await getProducts()).filter((p) => favoriteSlugs.has(p.slug));
  const inProgress = orders.filter((o) => o.status !== "terminée" && o.status !== "annulée").length;
  const referral = user.email ? await getReferralCode(user.email) : null;

  const firstName = String(user.user_metadata?.full_name ?? "").trim().split(" ")[0];
  const summary = !orders.length
    ? user.email
    : `${orders.length} commande${orders.length > 1 ? "s" : ""} ou demande${orders.length > 1 ? "s" : ""}, ${inProgress ? `${inProgress} en cours` : "rien en cours"}`;

  return (
    <Container className="pb-24 pt-10 sm:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <div>
          <h1 className="titre text-[42px] sm:text-[60px]">Bonjour{firstName && ` ${firstName}`}</h1>
          <p className="mt-3 text-[18px] text-muted">{summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {admin && (
            <Link href="/admin" className={mainBtn}>
              Gestionnaire
            </Link>
          )}
          <Link href="/compte/parametres" className={quietBtn}>
            Paramètres
          </Link>
          <form action={signOut}>
            <button type="submit" className={quietBtn}>
              Se déconnecter
            </button>
          </form>
        </div>
      </div>

      <section className="mt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="titre text-[28px] sm:text-[34px]">Mes commandes</h2>
          {orders.length > 0 && <TextLink href="/boutique">Nouvelle commande</TextLink>}
        </div>

        {orders.length > 0 ? (
          <ul className="mt-6 space-y-3">
            {orders.map((o) => {
              const type = requestTypes.find((t) => t.id === o.kind), track = o.tracking_number && o.carrier ? carrierTrackingUrl(o.carrier, o.tracking_number) : null;
              return (
                <li key={o.id} className="grid gap-x-10 gap-y-5 rounded-tile bg-panel p-6 sm:p-7 lg:grid-cols-[1fr_260px] lg:items-center">
                  <div className="min-w-0">
                    <h3 className="rond truncate text-[20px] font-semibold tracking-[-0.01em]">
                      {o.product_name ?? o.details?.slice(0, 80) ?? "Demande"}
                      {o.quantity > 1 && <span className="font-normal text-muted"> × {o.quantity}</span>}
                    </h3>
                    <p className="mt-1 text-muted">
                      {type?.label ?? o.kind} {orderRef(o.id)}, le {dateFmt.format(new Date(o.created_at))}
                    </p>
                    <p className="mt-1 tabular-nums">
                      {o.final_cents !== null ? formatPrice(o.final_cents) : o.estimated_cents !== null ? `${formatPrice(o.estimated_cents)} estimé` : "Devis à venir"}
                    </p>
                  </div>
                  <div>
                    <Tracker status={o.status} shop={o.kind === "commande"} />
                    <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
                      {track && (
                        <a href={track} target="_blank" rel="noreferrer" className="font-medium text-accent underline underline-offset-3">
                          Suivre le colis
                        </a>
                      )}
                      <Link href={`/signaler?sujet=commande&commande=${orderRef(o.id).slice(1)}`} className="text-muted underline underline-offset-3 hover:text-fg">
                        Un problème ?
                      </Link>
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-6 rounded-tile bg-panel px-6 py-14 text-center">
            <p className="titre text-[26px]">Pas encore de commande</p>
            <p className="mx-auto mt-2 max-w-md text-muted">Vos commandes et vos demandes de devis apparaîtront ici, avec leur suivi.</p>
            <div className="mt-6">
              <PrimaryLink href="/personnalisation">Commencer à personnaliser</PrimaryLink>
            </div>
          </div>
        )}
      </section>

      {referral && (
        <section className="mt-3 flex flex-col gap-5 rounded-tile bg-panel p-6 sm:flex-row sm:items-center sm:p-7">
          <div className="min-w-0 flex-1">
            <h2 className="rond text-[20px] font-semibold tracking-[-0.01em]">Parrainez un ami</h2>
            <p className="mt-1 max-w-xl text-muted">
              Il a {REFERRAL_PERCENT} % de réduction sur sa première commande avec votre code, et vous recevez un bon de {formatPrice(REFERRAL_REWARD_CENTS)}{" "}
              dès qu&apos;il a payé.
            </p>
          </div>
          <p className="titre select-all rounded-2xl bg-bg px-6 py-4 text-center text-[24px] !tracking-[0.04em]">{referral.code}</p>
        </section>
      )}

      <section className="mt-20">
        <h2 className="titre text-[28px] sm:text-[34px]">Mes favoris</h2>
        {favorites.length > 0 ? (
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
            {favorites.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} favorite showFavorite />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-muted">
            Aucun favori pour l&apos;instant. Touchez le cœur sur la photo d&apos;un article de la <Link href="/boutique" className="text-fg underline underline-offset-3 hover:text-accent">boutique</Link> pour le retrouver ici.
          </p>
        )}
      </section>
    </Container>
  );
}
