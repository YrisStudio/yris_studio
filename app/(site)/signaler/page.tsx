import type { Metadata } from "next";
import { Container } from "@/components/ui";
import ReportForm from "./ReportForm";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Signaler un problème",
  description: "Un souci avec une commande, le site ou votre compte ? Prévenez-nous.",
};

export default async function SignalerPage({
  searchParams,
}: {
  searchParams: Promise<{ sujet?: string; commande?: string }>;
}) {
  const { sujet, commande } = await searchParams;
  const user = await getUser();
  const formUser = user ? { name: String(user.user_metadata?.full_name ?? ""), email: user.email ?? "" } : null;

  return (
    <Container className="max-w-2xl pb-24 pt-10 sm:pt-16">
      <h1 className="titre text-[42px] sm:text-[60px]">Un problème ?</h1>
      <p className="mt-4 text-[18px] text-muted">Une commande, le site, votre compte : dites-nous tout, on revient vers vous rapidement.</p>
      <div className="mt-10">
        <ReportForm user={formUser} initialCategory={sujet} initialOrder={commande} />
      </div>
    </Container>
  );
}
