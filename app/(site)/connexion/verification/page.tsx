import type { Metadata } from "next";
import { redirect } from "next/navigation";
import MfaChallenge from "./MfaChallenge";
import { Container } from "@/components/ui";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Vérification", robots: { index: false } };

// Deuxième étape de connexion au gestionnaire : le code à 6 chiffres de l'appli d'authentification.
export default async function VerificationPage() {
  if (!(await getUser())) redirect("/connexion?next=/admin");
  return (
    <Container className="min-h-[70vh] max-w-md pb-24 pt-16 sm:pt-24">
      <h1 className="titre text-[38px] sm:text-[52px]">Vérification</h1>
      <p className="mt-3 text-[18px] text-muted">Ouvrez votre appli d&apos;authentification et saisissez le code à 6 chiffres affiché pour Yris.</p>
      <MfaChallenge />
    </Container>
  );
}
