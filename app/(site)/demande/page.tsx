import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container, Eyebrow } from "@/components/ui";
import RequestForm from "./RequestForm";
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
  searchParams: Promise<{ type?: string; article?: string; perso?: string; client?: string; service?: string }>;
}) {
  const { type, article, perso, client, service } = await searchParams;
  const initialType = (requestTypes.find((t) => t.id === type)?.id ?? "sur-mesure") as RequestType;
  const products = await getProducts();
  const product = products.find((p) => p.slug === article);

  const proService = proServices.find((s) => s.id === service);
  const here = `/demande?type=${initialType}${product ? `&article=${product.slug}` : ""}${perso ? "&perso" : ""}${client === "entreprise" ? "&pro" : ""}${proService ? `&${proService.id}` : ""}`;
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
    <section className="grid-bg relative overflow-hidden pb-24 pt-10 sm:pt-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-3xl rounded-full bg-fg/[0.05] blur-[140px]" />
      <Container className="relative max-w-[680px]">
        <div className="text-center">
          <Eyebrow>{pro ? "Devis entreprise" : "Devis gratuit"}</Eyebrow>
          <h1 className="mt-5 text-4xl font-medium tracking-tight sm:mt-6 sm:text-6xl">
            {pro ? "Parlons de votre projet." : "Parlons de votre pièce."}
          </h1>
          <p className="mx-auto mt-4 max-w-md text-[15px] text-muted">
            {pro
              ? "Gratuit et sans engagement, réponse sous 48 heures. Le devis est établi au nom de votre société."
              : "Sans engagement, réponse sous 48 heures."}
          </p>
        </div>
        <div className="mt-8 rounded-2xl border border-line-strong bg-panel p-5 sm:mt-12 shadow-[0_40px_120px_-30px_rgb(0_0_0/0.9)] sm:p-8">
          <RequestForm
            key={here}
            initialType={initialType}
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
        <p className="mt-6 text-center text-sm text-muted">
          Un fichier de plus de 50 Mo ? Écrivez-nous à{" "}
          <a href={`mailto:${site.email}`} className="text-accent-2 hover:text-white">
            {site.email}
          </a>
          .
        </p>
      </Container>
    </section>
  );
}
