"use client";

import { useSyncExternalStore } from "react";
import { deliveryRange, rangeText, today } from "@/lib/dates";
import { PERSO_LEAD_DAYS } from "@/lib/perso";

const never = () => () => {};

// Jour d'aujourd'hui à Paris (en millisecondes), ou 0 tant que la page est celle préparée à l'avance par le serveur.
export const useToday = () => useSyncExternalStore(never, () => today().getTime(), () => 0);

// « entre le 4 et le 5 janvier », calculé sur l'appareil : une page préparée hier n'annonce jamais une date passée.
export default function Delivery({ lead = PERSO_LEAD_DAYS, before = "" }: { lead?: number; before?: string }) {
  const t = useToday();
  if (!t) return <>{lead ? `Imprimé sous ${lead} jour${lead > 1 ? "s ouvrés" : " ouvré"}` : "Prêt à partir"}</>;
  return <>{before + rangeText(deliveryRange(new Date(t), lead))}</>;
}
