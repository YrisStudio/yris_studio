import { Lock, PackageCheck, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import Delivery from "@/components/Delivery";
import { formatPrice, SHOP_SHIPPING_CENTS } from "@/lib/site";

// Ce qui rassure, juste à côté du bouton d'achat. Que des engagements déjà écrits dans les CGV.
// perso : objet fait au nom du client, donc sans droit de retour.
export default function Reassurance({ lead, perso = false, stock = false }: { lead?: number; perso?: boolean; stock?: boolean }) {
  const rows = [
    { Icon: Truck, text: stock ? "En stock, expédié sous 24 h" : <Delivery lead={lead} before="Livraison estimée " /> },
    { Icon: PackageCheck, text: `${formatPrice(SHOP_SHIPPING_CENTS)} de livraison suivie, ou retrait gratuit` },
    { Icon: Lock, text: "Paiement sécurisé : carte, Apple Pay, Google Pay" },
    { Icon: ShieldCheck, text: "Un défaut ? On le réimprime, sans frais" },
    ...(perso ? [] : [{ Icon: RotateCcw, text: "14 jours pour changer d'avis" }]),
  ];
  return (
    <div>
      <ul className="space-y-2.5">
        {rows.map(({ Icon, text }, i) => (
          <li key={i} className="flex items-start gap-3 text-[16px]">
            <Icon size={20} strokeWidth={1.8} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <span>{text}</span>
          </li>
        ))}
      </ul>
      {perso && <p className="mt-3 text-[15px] text-muted">Fabriqué à votre nom : il n&apos;est ni repris ni échangé, sauf s&apos;il a un défaut.</p>}
    </div>
  );
}
