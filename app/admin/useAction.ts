import { useCallback, useRef, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";

// Lance une action serveur depuis un bouton : [en cours ?, lancer]. En cours jusqu'à ce que la page à jour soit affichée.
// Si la connexion coupe, on le dit, et la page reste là.
export function useAction(): [boolean, (fn: () => Promise<unknown>) => void] {
  const [pending, start] = useTransition();
  const busy = useRef(false); // deux clics collés, avant que le bouton soit grisé : le deuxième ne compte pas
  const run = useCallback((fn: () => Promise<unknown>) => {
    if (busy.current) return;
    busy.current = true;
    start(async () => {
      try {
        await fn();
      } catch (e) {
        unstable_rethrow(e); // une redirection de Next n'est pas une erreur
        alert("La connexion a coupé. Recharge la page pour voir si c'est fait, avant de réessayer.");
      } finally {
        busy.current = false;
      }
    });
  }, []);
  return [pending, run];
}
