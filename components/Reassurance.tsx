import { FileText, Lock, PackageCheck, RotateCcw, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import Delivery from "@/components/Delivery";
import { PERSO_QUOTE } from "@/lib/perso";
import { formatPrice, SHOP_SHIPPING_CENTS } from "@/lib/site";

// Ce qui rassure, juste à côté du bouton d'achat. Que des engagements déjà écrits dans les CGV.
// perso : objet fait au nom du client, donc sans droit de retour.
export default function Reassurance({ lead, perso = false, stock = false }: { lead?: number; perso?: boolean; stock?: boolean }) {
  if (perso && PERSO_QUOTE)
    return (
      <List
        rows={[
          { Icon: FileText, text: "Votre prix par email sous 48 heures, gratuit et sans engagement" },
          { Icon: Lock, text: "Rien à payer avant d'avoir accepté le devis" },
          { Icon: PackageCheck, text: "Livraison suivie, ou retrait gratuit" },
          { Icon: ShieldCheck, text: "Un défaut ? On le réimprime, sans frais" },
        ]}
      />
    );
  const rows = [
    { Icon: Truck, text: stock ? "En stock, expédié sous 24 h" : <Delivery lead={lead} before="Livraison estimée " /> },
    { Icon: PackageCheck, text: `${formatPrice(SHOP_SHIPPING_CENTS)} de livraison suivie, ou retrait gratuit` },
    { Icon: Lock, text: "Paiement sécurisé : carte, Apple Pay, Google Pay" },
    { Icon: ShieldCheck, text: "Un défaut ? On le réimprime, sans frais" },
    ...(perso ? [] : [{ Icon: RotateCcw, text: "14 jours pour changer d'avis" }]),
  ];
  return (
    <div>
      <List rows={rows} />
      {perso && <p className="mt-3 text-[15px] text-muted">Fabriqué à votre nom : il n&apos;est ni repris ni échangé, sauf s&apos;il a un défaut.</p>}
    </div>
  );
}

function List({ rows }: { rows: { Icon: LucideIcon; text: React.ReactNode }[] }) {
  return (
    <ul className="space-y-2.5">
      {rows.map(({ Icon, text }, i) => (
        <li key={i} className="flex items-start gap-3 text-[16px]">
          <Icon size={20} strokeWidth={1.8} className="mt-0.5 shrink-0 text-accent" aria-hidden />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}
