"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Le gestionnaire reste souvent ouvert (téléphone, onglet). Quand on y revient après une minute ou plus,
// on redemande la page : les commandes et les mails affichés sont toujours ceux du moment.
export default function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let at = Date.now();
    const back = () => {
      if (document.visibilityState !== "visible" || Date.now() - at < 60_000) return;
      at = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [router]);
  return null;
}
