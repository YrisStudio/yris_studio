import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui";
import AuthForm from "./AuthForm";
import { authEnabled, getUser, safeNext } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Connexion",
  robots: { index: false },
};

const reasons: Record<string, string> = {
  commande: "Connectez-vous pour passer commande et la retrouver dans votre compte.",
  favoris: "Connectez-vous pour enregistrer vos articles favoris.",
};

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; raison?: string; mode?: string; erreur?: string }>;
}) {
  const { next: rawNext, raison, mode, erreur } = await searchParams;
  const next = safeNext(rawNext);
  if (await getUser()) redirect(next);

  return (
    <Container className="pb-24 pt-8 sm:pt-12">
      {erreur === "lien" && (
        <p role="alert" className="mb-6 rounded-2xl bg-red-50 px-5 py-4 text-red-800">
          Ce lien a expiré ou a déjà servi. Connectez-vous, ou recréez votre compte.
        </p>
      )}
      {authEnabled ? (
        <AuthForm next={next} initialMode={mode === "inscription" ? "inscription" : "connexion"} reason={raison ? reasons[raison] : undefined} />
      ) : (
        <p className="py-20 text-center text-muted">Les comptes ne sont pas encore activés sur ce site.</p>
      )}
    </Container>
  );
}
