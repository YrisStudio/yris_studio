import type { Metadata } from "next";
import { Container, SecondaryLink } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Désinscription", robots: { index: false } };

// Lien « Se désinscrire » des newsletters : un seul clic, sans compte.
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  let ok = false;
  if (t && /^[0-9a-f-]{36}$/i.test(t)) {
    const supabase = await createClient();
    const { error } = await supabase.rpc("newsletter_unsubscribe", { p_token: t });
    ok = !error;
  }
  return (
    <Container className="min-h-[60vh] max-w-xl pb-24 pt-20 text-center sm:pt-28">
      <h1 className="titre text-[38px] sm:text-[52px]">{ok ? "C'est fait." : "Lien invalide"}</h1>
      <p className="mt-4 text-[18px] text-muted">
        {ok ? "Vous ne recevrez plus la newsletter de Yris Studio. Les emails liés à vos commandes continuent normalement." : "Ce lien de désinscription n'est pas valable. Écrivez-nous et on vous retire tout de suite."}
      </p>
      <div className="mt-8">
        <SecondaryLink href="/">Retour au site</SecondaryLink>
      </div>
    </Container>
  );
}
