"use client";

import { useEffect, useState } from "react";

// React 19.2 oublie parfois de redessiner quand la réponse du serveur arrive pendant qu'il dessine : l'écran reste sur
// l'ancienne page, le bouton sur « Envoi… », alors que tout est fait (react/react#36134, corrigé à partir de Next 16.3).
// Le moindre changement d'état le réveille : on en fait un, invisible, après chaque réponse.
// À retirer en passant à Next 16.3 ou plus.
export default function Wake() {
  const [, tick] = useState(0);
  useEffect(() => {
    const observer = new PerformanceObserver(() => {
      for (const ms of [20, 100, 400, 1500]) setTimeout(() => tick((n) => n + 1), ms);
    });
    observer.observe({ entryTypes: ["resource"] });
    return () => observer.disconnect();
  }, []);
  return null;
}
