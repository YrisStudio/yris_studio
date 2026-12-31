"use client";

import ModelButton from "@/app/admin/ModelButton";
import ObjectView from "@/components/three/ObjectView";
import { persoBySlug, type PersoValues } from "@/lib/perso";

// L'objet tel que le client l'a vu, et son fichier d'impression.
export default function PrintFile({ slug, values }: { slug: string; values: PersoValues }) {
  const product = persoBySlug(slug)!;
  return (
    <>
      <ObjectView product={product} values={values} label={`${product.name}, vu par le client`} props={false} className="mt-3 h-56 w-full rounded-md bg-[#f1f2f0]" />
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <ModelButton slug={slug} values={values} />
        <p className="text-[12px] text-muted">À ouvrir dans Bambu Studio : à l&apos;échelle, une pièce par couleur.</p>
      </div>
    </>
  );
}
