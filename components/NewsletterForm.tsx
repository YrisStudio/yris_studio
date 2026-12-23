"use client";

import { useActionState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { subscribeNewsletter, type NewsletterState } from "@/app/(site)/newsletter/actions";

// Inscription à la newsletter (pied de page) : une adresse, une case de consentement implicite au clic.
export default function NewsletterForm() {
  const [state, action, pending] = useActionState<NewsletterState, FormData>(subscribeNewsletter, { status: "idle" });
  if (state.status === "success")
    return (
      <p className="flex items-center gap-2 font-medium">
        <Check size={18} className="text-accent" aria-hidden /> Merci, c&apos;est noté !
      </p>
    );
  return (
    <form action={action}>
      <p className="rond font-semibold">Les nouveautés de l&apos;atelier</p>
      <p className="mt-1 text-muted">Une fois par mois, pas plus.</p>
      <div className="mt-4 flex items-center gap-1 rounded-full border border-line-strong bg-bg p-1 transition focus-within:border-fg">
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="votre@email.fr"
          aria-label="Votre email"
          className="min-w-0 flex-1 bg-transparent px-4 py-2 text-[16px] outline-none placeholder:text-muted/80"
        />
        <input type="text" name="site_web" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <button type="submit" disabled={pending} className="shrink-0 rounded-full bg-fg px-4 py-2.5 text-[15px] font-semibold text-bg transition hover:opacity-85 disabled:opacity-60">
          {pending ? <LoaderCircle size={18} className="animate-spin" aria-hidden /> : "S'inscrire"}
        </button>
      </div>
      <p className="mt-2 text-[14px] text-muted">Désinscription en un clic dans chaque email.</p>
      {state.status === "error" && <p className="mt-1 text-[14px] text-red-700">{state.message}</p>}
    </form>
  );
}
