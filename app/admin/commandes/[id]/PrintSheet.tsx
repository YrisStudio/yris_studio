import { colorHex, defaultValues, persoBySlug, persoLines } from "@/lib/perso";
import type { AdminOrder } from "@/lib/orders";
import PrintFile from "./PrintFile";

// Fiche d'impression : pour chaque objet personnalisé de la commande, exactement ce qu'il faut imprimer
// (texte, couleurs, choix) et la consigne d'atelier du modèle. Rien à deviner pour l'atelier.
export default function PrintSheet({ items }: { items: NonNullable<AdminOrder["items"]> }) {
  const perso = items
    .map((i) => {
      const p = persoBySlug(i.slug);
      if (!p) return null;
      // Commandes passées avant le moteur : le prénom et « Fond / Lettres » étaient rangés à part.
      const legacy = i as typeof i & { perso?: string };
      const opts = i.opts ?? (legacy.perso ? { texte: legacy.perso, fond: i.color.split(" / ")[0], lettres: i.color.split(" / ")[1] } : null);
      return opts ? { item: i, product: p, lines: persoLines(p, opts), values: { ...defaultValues(p), ...opts } } : null;
    })
    .filter((x) => x !== null);
  if (!perso.length) return null;

  return (
    <ol className="space-y-3">
      {perso.map(({ item, product, lines, values }, n) => (
        <li key={n} className="rounded-md border border-line bg-bg/50 p-3">
          <p className="flex flex-wrap items-baseline justify-between gap-2 text-[13.5px] font-medium">
            <span>{product.name}</span>
            <span className="rounded bg-fg/10 px-1.5 py-0.5 font-mono text-[12px]">× {item.qty}</span>
          </p>
          <dl className="mt-2 grid gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-[auto_1fr]">
            {lines.map((l) => (
              <div key={l.id} className="contents">
                <dt className="text-muted">{l.label}</dt>
                <dd className="flex items-center gap-2">
                  {l.kind === "color" && <span className="size-3.5 rounded-full border border-fg/25" style={{ background: colorHex(l.value) }} aria-hidden />}
                  <span className={l.kind === "text" ? "rounded bg-fg/5 px-1.5 font-mono text-[14px] text-fg" : ""}>{l.value}</span>
                </dd>
              </div>
            ))}
          </dl>
          <PrintFile slug={item.slug} values={values} />
          {product.print && <p className="mt-2.5 border-t border-line pt-2 text-[12px] text-muted">{product.print}</p>}
        </li>
      ))}
    </ol>
  );
}
