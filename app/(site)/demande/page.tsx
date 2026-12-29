import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui";
import RequestForm from "./RequestForm";
import { PERSO_QUOTE, persoById } from "@/lib/perso";
import { getProducts } from "@/lib/products";
import { companyFromMeta, proServices, requestTypes, site, type RequestType } from "@/lib/site";
import { authEnabled, getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Demande",
  description: "Commandez un article, demandez une pièce sur mesure ou proposez votre projet d'impression 3D.",
};

export default async function DemandePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; article?: string; perso?: string; objet?: string; client?: string; service?: string }>;
}) {
  const { type, article, perso, objet, client, service } = await searchParams;
  const initialType = (requestTypes.find((t) => t.id === type)?.id ?? "sur-mesure") as RequestType;
  const products = await getProducts();
  // Objet réglé sur le site : ses réglages arrivent après le #, lus par le formulaire.
  const object = PERSO_QUOTE && initialType !== "commande" ? persoById(objet ?? "") : undefined;
  const product = products.find((p) => p.slug === article);

  const proService = proServices.find((s) => s.id === service);
  const here = `/demande?type=${initialType}${product ? `&article=${product.slug}` : ""}${perso ? "&perso" : ""}${object ? `&objet=${object.id}` : ""}${client === "entreprise" ? "&pro" : ""}${proService ? `&${proService.id}` : ""}`;
  const loginHref = `/connexion?raison=commande&next=${encodeURIComponent(`/demande?type=commande${product ? `&article=${product.slug}` : ""}`)}`;

  // Pas besoin de compte pour visiter ou demander un devis, seulement pour commander.
  const user = await getUser();
  const requireLogin = authEnabled && !user;
  if (initialType === "commande" && requireLogin) redirect(loginHref);

  // Société enregistrée dans le compte : le formulaire s'ouvre en mode entreprise, déjà rempli.
  const company = companyFromMeta(user?.user_metadata);
  const pro = client === "entreprise" || Boolean(company);
  const formUser = user
    ? { name: String(user.user_metadata?.full_name ?? ""), email: user.email ?? "" }
    : null;
  // Article « sur devis » : on pré-remplit la description.
  // Venue de la page Personnalisation : le récapitulatif du modèle choisi.
  const initialDetails =
    proService && initialType !== "commande"
      ? `${proService.title} : `
      : perso && initialType !== "commande"
      ? perso.slice(0, 400)
      : product && product.priceCents === null && initialType !== "commande"
        ? `${product.name} : `
        : undefined;

  return (
    <Container className="max-w-3xl pb-24 pt-10 sm:pt-16">
      <h1 className="titre text-[42px] sm:text-[68px]">{object ? "Votre devis gratuit" : pro ? "Parlons de votre projet" : "Parlons de votre pièce"}</h1>
      <p className="mt-4 max-w-xl text-[18px] text-muted">
        {object
          ? "Vérifiez votre objet, dites-nous où vous répondre : vous recevez votre prix sous 48 heures, sans engagement."
          : pro
          ? "Devis gratuit sous 48 heures, au nom de votre société."
          : "Un fichier, une photo, même de la pièce cassée, ou quelques mots. Devis gratuit sous 48 heures."}
      </p>
      <div className="mt-12">
        <RequestForm
          key={here}
          initialType={initialType}
          objectId={object?.id}
          initialArticle={product?.slug}
          orderable={products.filter((p) => p.priceCents !== null).map((p) => ({ slug: p.slug, name: p.name, priceCents: p.priceCents }))}
          initialDetails={initialDetails}
          user={formUser}
          loginHref={loginHref}
          requireLogin={requireLogin}
          initialPro={pro}
          company={company}
        />
      </div>
      <p className="mt-8 text-center text-[15px] text-muted">
        Un fichier de plus de 50 Mo ? Écrivez-nous à{" "}
        <a href={`mailto:${site.email}`} className="text-fg underline underline-offset-3 hover:text-accent">
          {site.email}
        </a>
        .
      </p>
    </Container>
  );
}
