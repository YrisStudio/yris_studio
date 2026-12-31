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
export const stepMeta: Record<Step, { action: string; todo: boolean; pill: string }> = {
  prix: { action: "Donner un prix", todo: true, pill: "bg-red-400/15 text-red-300" },
  lancer: { action: "Lancer l'impression", todo: true, pill: "bg-red-400/15 text-red-300" },
  impression: { action: "Finir l'impression", todo: true, pill: "bg-amber-400/15 text-amber-300" },
  envoi: { action: "Envoyer le colis", todo: true, pill: "bg-accent/15 text-accent" },
  attente: { action: "Attendre le client", todo: false, pill: "bg-sky-400/15 text-sky-300" },
  fini: { action: "Terminée", todo: false, pill: "bg-fg/10 text-muted" },
  annulee: { action: "Annulée", todo: false, pill: "bg-fg/10 text-muted" },
};

// Les statuts affichés, dans l'ordre où s'en occuper.
export type Pile = { id: string; label: string; hint: string; steps: Step[]; dot: string };
export const openPiles: Pile[] = [
  { id: "a-traiter", label: "À traiter", hint: "C'est à toi : donner un prix ou lancer l'impression.", steps: ["prix", "lancer"], dot: "bg-red-400" },
  { id: "a-envoyer", label: "Colis à envoyer", hint: "La pièce est prête, il reste à la poster.", steps: ["envoi"], dot: "bg-accent" },
  { id: "en-impression", label: "En impression", hint: "Quand la pièce est prête, dis-le dans la commande.", steps: ["impression"], dot: "bg-amber-400" },
  { id: "en-attente", label: "En attente du client", hint: "Il a reçu ton prix, il n'a pas encore dit oui.", steps: ["attente"], dot: "bg-sky-400" },
];
export const closedPiles: Pile[] = [
  { id: "terminees", label: "Terminées", hint: "Plus rien à faire.", steps: ["fini"], dot: "bg-fg/40" },
  { id: "annulees", label: "Annulées", hint: "", steps: ["annulee"], dot: "bg-fg/40" },
];

// Code postal qui n'a pas la forme française : port plus cher et douane possibles.
export const looksAbroad = (o: Pick<AdminOrder, "delivery" | "postal_code">) =>
  o.delivery === "livraison" && Boolean(o.postal_code) && !/^\d{5}$/.test(o.postal_code!.replace(/\s/g, ""));
