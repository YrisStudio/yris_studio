"use client";

// Fichier d'impression d'un objet personnalisé, fabriqué ici même à partir des réglages de la commande :
// ce sont les volumes que le client a vus, à l'échelle, une pièce par couleur. À ouvrir dans Bambu Studio.
import { useState } from "react";
import { Download } from "lucide-react";
import { persoBySlug, type PersoValues } from "@/lib/perso";

export default function ModelButton({ slug, values, label = "Télécharger le modèle", className }: { slug: string; values: PersoValues; label?: string; className?: string }) {
  const [state, setState] = useState<"" | "busy" | "error">("");

  async function save() {
    setState("busy");
    try {
      const [{ print3mf }, { loadFace }] = await Promise.all([import("@/components/three/export3mf"), import("@/components/three/font")]);
      const { name, data } = print3mf(persoBySlug(slug)!, values, await loadFace());
      const url = URL.createObjectURL(new Blob([data], { type: "model/3mf" }));
      Object.assign(document.createElement("a"), { href: url, download: name }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setState("");
    } catch {
      setState("error");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={save}
        disabled={state === "busy"}
        className={className ?? "inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13.5px] font-medium text-on-accent transition hover:brightness-110 disabled:opacity-60"}
      >
        <Download size={15} className="shrink-0" aria-hidden /> {state === "busy" ? "Préparation…" : label}
      </button>
      {state === "error" && (
        <span role="alert" className="text-[12.5px] text-red-300">
          Le fichier n&apos;a pas pu être créé. Vérifie ta connexion et réessaie.
        </span>
      )}
    </>
  );
}
