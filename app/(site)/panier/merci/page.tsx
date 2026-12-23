import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import ClearCart from "./ClearCart";
import { Container, PrimaryLink, SecondaryLink } from "@/components/ui";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Merci pour votre commande", robots: { index: false } };

const next = [
  { title: "Votre reçu arrive par email", text: "Dans quelques instants. Pensez à regarder les indésirables." },
  { title: "On imprime votre commande", text: "Puis chaque pièce est vérifiée à la main." },
  { title: "Vous recevez le numéro de suivi", text: "Le jour où le colis part, ou un message quand il est prêt à retirer." },
];

// Stripe renvoie ici le client après un paiement accepté.
export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const user = await getUser();
  const safeRef = ref && /^#?[0-9A-Fa-f]{4,12}$/.test(ref) ? ref : null;

  return (
    <Container className="max-w-3xl pb-28 pt-14 sm:pt-24">
      <ClearCart />
      <div className="text-center">
        <CheckCircle2 className="mx-auto size-16 text-accent" strokeWidth={1.5} aria-hidden />
        <h1 className="titre mt-5 text-[38px] sm:text-[60px]">Merci, c&apos;est payé !</h1>
        <p className="mt-4 text-[18px] text-muted">
          {safeRef ? `Votre commande ${safeRef} est enregistrée.` : "Votre commande est enregistrée."}
        </p>
      </div>
      <ol className="mt-12 space-y-3">
        {next.map((s, i) => (
          <li key={s.title} className="flex gap-4 rounded-3xl bg-panel p-5 sm:p-6">
            <span className="rond grid size-9 shrink-0 place-items-center rounded-full bg-cta font-bold text-on-cta">{i + 1}</span>
            <div>
              <h2 className="rond font-semibold">{s.title}</h2>
              <p className="text-muted">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        {user && <PrimaryLink href="/compte">Suivre ma commande</PrimaryLink>}
        <SecondaryLink href="/">Retour à l&apos;accueil</SecondaryLink>
      </div>
    </Container>
  );
}
