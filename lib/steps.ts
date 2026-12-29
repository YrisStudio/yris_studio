// Où en est une commande, et ce qu'il reste à faire : la même réponse sur l'accueil, la liste et la fiche.
import type { AdminOrder } from "@/lib/orders";

export type Step = "prix" | "attente" | "lancer" | "impression" | "envoi" | "fini" | "annulee";

export function stepOf(o: Pick<AdminOrder, "status" | "payment" | "delivery" | "tracking_number" | "shipped_at">): Step {
  if (o.status === "annulée") return "annulee";
  if (o.status === "devis envoyé") return "attente";
  if (o.status === "en impression") return "impression";
  if (o.status === "terminée") return o.delivery === "livraison" && !o.tracking_number && !o.shipped_at ? "envoi" : "fini";
  // Payée en ligne : le prix est déjà réglé, il n'y a plus qu'à imprimer.
  return o.payment === "payée" ? "lancer" : "prix";
}

// todo : c'est à l'atelier d'agir. Sinon on attend, ou c'est terminé.
export const stepMeta: Record<Step, { action: string; group: string; hint: string; todo: boolean; pill: string }> = {
  prix: { action: "Donner un prix", group: "Prix à donner", hint: "Le client attend ton prix.", todo: true, pill: "bg-red-400/15 text-red-300" },
  lancer: { action: "Lancer l'impression", group: "Payées, à lancer", hint: "Le client a déjà payé.", todo: true, pill: "bg-red-400/15 text-red-300" },
  impression: { action: "Finir l'impression", group: "En impression", hint: "Quand la pièce est prête, dis-le ici.", todo: true, pill: "bg-amber-400/15 text-amber-300" },
  envoi: { action: "Envoyer le colis", group: "Colis à envoyer", hint: "La pièce est prête, il reste à la poster.", todo: true, pill: "bg-accent/15 text-accent" },
  attente: { action: "Attendre le client", group: "En attente du client", hint: "Il a reçu ton prix, il n'a pas encore dit oui.", todo: false, pill: "bg-sky-400/15 text-sky-300" },
  fini: { action: "Terminée", group: "Terminées", hint: "Plus rien à faire.", todo: false, pill: "bg-fg/10 text-muted" },
  annulee: { action: "Annulée", group: "Annulées", hint: "", todo: false, pill: "bg-fg/10 text-muted" },
};

export const todoSteps: Step[] = ["prix", "lancer", "envoi", "impression"];

// Code postal qui n'a pas la forme française : port plus cher et douane possibles.
export const looksAbroad = (o: Pick<AdminOrder, "delivery" | "postal_code">) =>
  o.delivery === "livraison" && Boolean(o.postal_code) && !/^\d{5}$/.test(o.postal_code!.replace(/\s/g, ""));
