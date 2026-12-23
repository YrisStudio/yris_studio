"use client";

// Fichier d'impression d'un objet personnalisé, fabriqué ici même à partir des réglages de la commande :
// ce sont les volumes que le client a vus, à l'échelle, une pièce par couleur.
import { useState } from "react";
import { Download } from "lucide-react";
import ObjectView from "@/components/three/ObjectView";
import { persoBySlug, type PersoValues } from "@/lib/perso";

export default function PrintFile({ slug, values }: { slug: string; values: PersoValues }) {
  const product = persoBySlug(slug)!;
  const [state, setState] = useState<"" | "busy" | "error">("");

  async function save() {
    setState("busy");
    try {
      const [{ print3mf }, { loadFace }] = await Promise.all([import("@/components/three/export3mf"), import("@/components/three/font")]);
      const { name, data } = print3mf(product, values, await loadFace());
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
      <ObjectView product={product} values={values} label={`${product.name}, vu par le client`} props={false} className="mt-3 h-56 w-full rounded-md bg-[#f1f2f0]" />
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <button
          type="button"
          onClick={save}
          disabled={state === "busy"}
          className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-[12.5px] font-medium text-on-accent transition hover:brightness-110 disabled:opacity-60"
        >
          <Download size={13} aria-hidden /> {state === "busy" ? "Préparation…" : "Fichier d'impression (3MF)"}
        </button>
        <p className="text-[12px] text-muted" role="status">
          {state === "error" ? "Le fichier n'a pas pu être créé. Vérifiez la connexion, puis réessayez." : "À ouvrir dans Bambu Studio : à l'échelle, une pièce par couleur."}
        </p>
      </div>
    </>
  );
}
