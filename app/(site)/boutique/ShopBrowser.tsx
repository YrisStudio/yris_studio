"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { tactical } from "@/lib/fonts";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { categoryIcons } from "@/components/Art";
import { ProductCard } from "@/components/sections";
import { Container } from "@/components/ui";
import type { Collection } from "@/lib/products";
import { persoModels } from "@/lib/perso";
import { categoryLabel, categorySlug, formatPrice, shopCategories, subcategoryLabel, type Category, type Product } from "@/lib/site";

const sorts = [
  { id: "", label: "Notre sélection" },
  { id: "prix", label: "Prix croissant" },
  { id: "prix-desc", label: "Prix décroissant" },
  { id: "nom", label: "Nom (A → Z)" },
] as const;

const prices = [
  { id: "", label: "Tous les prix", test: () => true },
  { id: "moins-10", label: "Moins de 10 €", test: (c: number | null) => c !== null && c < 1000 },
  { id: "10-20", label: "10 € à 20 €", test: (c: number | null) => c !== null && c >= 1000 && c <= 2000 },
  { id: "plus-20", label: "Plus de 20 €", test: (c: number | null) => c !== null && c > 2000 },
  { id: "devis", label: "Sur devis", test: (c: number | null) => c === null },
] as const;

type Filters = { categorie: string | null; sous: string | null; tri: string | null; collection: string | null; q: string | null; prix: string | null };
type Props = { all: Product[]; collections: Collection[]; showFavorite: boolean };

// Modèles au prénom (page /personnalisation), montrés dans les rayons où on les chercherait.
const persoPlaces: Record<string, { cat: Category; sub: string }> = {
  "porte-cles": { cat: "Accessoires", sub: "porte-cles" },
  plaque: { cat: "Bureau", sub: "prenoms" },
};

// Lit les filtres dans l'adresse (?categorie=…&sous=…&tri=…&prix=…&q=…&collection=…).
// La page est préparée à l'avance : changer de filtre ne repasse pas par le serveur.
export function ShopBrowserFromUrl(props: Props) {
  const q = useSearchParams();
  const f: Filters = {
    categorie: q.get("categorie"),
    sous: q.get("sous"),
    tri: q.get("tri"),
    collection: q.get("collection"),
    q: q.get("q"),
    prix: q.get("prix"),
  };
  return <ShopBrowser {...props} {...f} />;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function ShopBrowser({
  all,
  collections,
  showFavorite,
  categorie = null,
  sous = null,
  tri = null,
  collection = null,
  q = null,
  prix = null,
}: Props & Partial<Filters>) {
  const router = useRouter();
  const cat = shopCategories.find((c) => categorySlug(c.id) === categorie) ?? null;
  const sub = cat && subcategoryLabel(cat.id, sous ?? "") ? sous : null;
  const currentCollection = collections.find((c) => c.slug === collection) ?? null;
  const sort = sorts.find((s) => s.id === tri)?.id ?? "";
  const price = prices.find((p) => p.id === prix) ?? prices[0];
  const query = (q ?? "").trim();

  // Construit l'adresse en gardant les autres filtres.
  const current: Filters = { categorie: cat ? categorySlug(cat.id) : null, sous: sub, tri: sort || null, collection: currentCollection?.slug ?? null, q: query || null, prix: price.id || null };
  const href = (change: Partial<Filters>) => {
    const next = { ...current, ...change };
    if (!next.categorie) next.sous = null;
    const params = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `/boutique${params ? `?${params}` : ""}`;
  };
  const go = (change: Partial<Filters>) => router.replace(href(change), { scroll: false });

  // Recherche : tapée dans le champ, appliquée à l'adresse après une courte pause.
  const [text, setText] = useState(query);
  const [lastQuery, setLastQuery] = useState(query);
  if (lastQuery !== query) {
    setLastQuery(query);
    setText(query);
  }
  useEffect(() => {
    if (text.trim() === query) return;
    const t = setTimeout(() => router.replace(href({ q: text.trim() || null }), { scroll: false }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const inScope = (p: Product, withPrice = true) =>
    (!cat || p.category === cat.id) &&
    (!sub || p.subcategory === sub) &&
    (!currentCollection || p.collections.includes(currentCollection.slug)) &&
    (!query || norm(`${p.name} ${p.text} ${categoryLabel(p.category)} ${subcategoryLabel(p.category, p.subcategory)}`).includes(norm(query))) &&
    (!withPrice || price.test(p.priceCents));

  let products = all.filter((p) => inScope(p));
  if (sort === "nom") products = [...products].sort((a, b) => a.name.localeCompare(b.name, "fr"));
  else if (sort) {
    // Les articles sur devis passent à la fin, quel que soit l'ordre.
    const v = (c: number | null) => (c === null ? Infinity : sort === "prix" ? c : -c);
    products = [...products].sort((a, b) => v(a.priceCents) - v(b.priceCents));
  }

  const perso = currentCollection
    ? []
    : persoModels.filter((m) => {
        const place = persoPlaces[m.id];
        return (
          (!cat || place.cat === cat.id) &&
          (!sub || place.sub === sub) &&
          price.test(m.priceCents) &&
          (!query || norm(`${m.name} ${m.text} prenom personnalise`).includes(norm(query)))
        );
      });

  const countCat = (c: Category) => all.filter((p) => p.category === c).length + persoModels.filter((m) => persoPlaces[m.id].cat === c).length;
  const countSub = (c: Category, s: string) =>
    all.filter((p) => p.category === c && p.subcategory === s).length + persoModels.filter((m) => persoPlaces[m.id].cat === c && persoPlaces[m.id].sub === s).length;
  const total = products.length + perso.length;
  const filtered = Boolean(cat || currentCollection || query || price.id);
  const title = sub && cat ? subcategoryLabel(cat.id, sub) : cat ? cat.label : currentCollection ? currentCollection.name : "Toute la boutique";

  const [panel, setPanel] = useState(false);
  const select =
    "appearance-none rounded-lg border border-line-strong bg-panel-2 bg-[length:14px] bg-[right_0.75rem_center] bg-no-repeat py-2 pl-3 pr-9 text-sm text-fg outline-none focus:border-accent";
  const chevron = { backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" };

  const sidebar = (
    <div className="space-y-8 text-sm">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Rayons</p>
        <ul className="mt-3 space-y-0.5">
          <li>
            <Link href={href({ categorie: null })} scroll={false} aria-current={!cat ? "page" : undefined} className="flex justify-between rounded-md px-2 py-1.5 hover:bg-fg/[0.05] aria-[current=page]:font-medium aria-[current=page]:text-accent">
              Tout <span className="font-mono text-[11px] text-muted">{all.length + persoModels.length}</span>
            </Link>
          </li>
          {shopCategories.map((c) => {
            const open = cat?.id === c.id;
            return (
              <li key={c.id}>
                <Link
                  href={href({ categorie: categorySlug(c.id), sous: null })}
                  scroll={false}
                  aria-current={open && !sub ? "page" : undefined}
                  className={`flex justify-between rounded-md px-2 py-1.5 hover:bg-fg/[0.05] aria-[current=page]:text-accent ${open ? "font-medium" : ""}`}
                >
                  {c.label} <span className="font-mono text-[11px] font-normal text-muted">{countCat(c.id)}</span>
                </Link>
                {open && (
                  <ul className="mb-2 ml-3 mt-0.5 border-l border-line pl-2">
                    {c.subs.map((s) => (
                      <li key={s.slug}>
                        <Link
                          href={href({ sous: s.slug })}
                          scroll={false}
                          aria-current={sub === s.slug ? "page" : undefined}
                          className="flex justify-between rounded-md px-2 py-1 text-muted hover:text-fg aria-[current=page]:font-medium aria-[current=page]:text-accent"
                        >
                          {s.label} <span className="font-mono text-[11px]">{countSub(c.id, s.slug)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Prix</p>
        <ul className="mt-3 space-y-0.5">
          {prices.map((p) => (
            <li key={p.id || "tous"}>
              <Link href={href({ prix: p.id || null })} scroll={false} aria-current={price.id === p.id ? "page" : undefined} className="block rounded-md px-2 py-1.5 hover:bg-fg/[0.05] aria-[current=page]:font-medium aria-[current=page]:text-accent">
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {collections.length > 0 && (
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">Collections</p>
          <ul className="mt-3 space-y-0.5">
            {collections.map((c) => (
              <li key={c.slug}>
                <Link
                  href={href({ collection: currentCollection?.slug === c.slug ? null : c.slug })}
                  scroll={false}
                  aria-current={currentCollection?.slug === c.slug ? "page" : undefined}
                  className="block rounded-md px-2 py-1.5 hover:bg-fg/[0.05] aria-[current=page]:font-medium aria-[current=page]:text-accent"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link href="/personnalisation" className="flex items-center gap-2 rounded-xl border border-line-strong bg-panel-2 p-3 hover:border-accent">
        <Sparkles size={16} className="shrink-0 text-accent" aria-hidden />
        <span>
          <span className="block font-medium">Au prénom</span>
          <span className="text-[12.5px] text-muted">Aperçu 3D en direct</span>
        </span>
      </Link>
    </div>
  );

  return (
    // Rayon Airsoft : la boutique prend le style sombre militaire de l'univers airsoft.
    <div className={cat?.id === "Airsoft" ? `theme-airsoft ${tactical.variable}` : undefined}>
      {/* Barre de recherche et de tri, collée en haut pendant le défilement. */}
      <div className="sticky top-16 z-30 border-b border-line bg-bg/90 backdrop-blur-xl">
        <Container className="flex items-center gap-2 py-3">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Rechercher dans la boutique</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={cat ? `Rechercher dans ${cat.label}…` : "Rechercher un article…"}
              className="w-full rounded-lg border border-line-strong bg-panel-2 py-2 pl-9 pr-3 text-base text-fg outline-none placeholder:text-muted focus:border-accent sm:text-sm"
            />
          </label>
          <select aria-label="Trier" value={sort} onChange={(e) => go({ tri: e.target.value || null })} className={`${select} hidden shrink-0 sm:block`} style={chevron}>
            {sorts.map((s) => (
              <option key={s.id || "sel"} value={s.id}>
                Trier : {s.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setPanel(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line-strong bg-panel-2 px-3 py-2 text-sm lg:hidden"
          >
            <SlidersHorizontal size={15} aria-hidden />
            Filtres
          </button>
        </Container>
      </div>

      <Container className="pt-6">
        {/* Fil d'Ariane */}
        <nav aria-label="Fil d'Ariane" className="flex flex-wrap items-center gap-1 text-sm text-muted">
          <Link href="/boutique" scroll={false} className="hover:text-fg">
            Boutique
          </Link>
          {cat && (
            <>
              <ChevronRight size={14} aria-hidden />
              <Link href={href({ sous: null })} scroll={false} className="hover:text-fg">
                {cat.label}
              </Link>
            </>
          )}
          {cat && sub && (
            <>
              <ChevronRight size={14} aria-hidden />
              <span className="text-fg">{subcategoryLabel(cat.id, sub)}</span>
            </>
          )}
        </nav>

        <div className="mt-6 grid gap-10 lg:grid-cols-[220px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-36">{sidebar}</div>
          </aside>

          <div className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">{title}</h2>
                <p className="mt-1 text-sm text-muted">
                  {total} article{total > 1 ? "s" : ""}
                  {query && <> pour « {query} »</>}
                  {price.id && <> · {price.label.toLowerCase()}</>}
                </p>
              </div>
              {filtered && (
                <Link href="/boutique" scroll={false} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
                  <X size={14} aria-hidden />
                  Effacer les filtres
                </Link>
              )}
            </div>

            {/* Sous-rayons du rayon choisi, en pastilles. */}
            {cat && (
              <nav aria-label="Sous-rayons" className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1">
                {[{ slug: null as string | null, label: `Tout ${cat.label.toLowerCase()}` }, ...cat.subs].map((s) => (
                  <Link
                    key={s.slug ?? "tout"}
                    href={href({ sous: s.slug })}
                    scroll={false}
                    aria-current={sub === s.slug ? "page" : undefined}
                    className="shrink-0 rounded-full border border-line-strong bg-panel-2 px-4 py-1.5 text-sm transition-colors hover:border-fg aria-[current=page]:border-fg aria-[current=page]:bg-fg aria-[current=page]:text-bg"
                  >
                    {s.label}
                  </Link>
                ))}
              </nav>
            )}

            {/* Accueil de la boutique : les rayons en grandes tuiles. */}
            {!filtered && (
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {shopCategories.map((c) => {
                  const Icon = categoryIcons[c.id];
                  return (
                    <Link
                      key={c.id}
                      href={href({ categorie: categorySlug(c.id), sous: null })}
                      scroll={false}
                      className="group rounded-2xl border border-line bg-panel-2 p-4 transition hover:-translate-y-0.5 hover:border-accent sm:p-5"
                    >
                      <Icon size={22} className="text-accent transition-transform group-hover:scale-110" aria-hidden />
                      <p className="mt-3 font-medium tracking-tight">{c.label}</p>
                      <p className="mt-1 hidden text-[13px] text-muted sm:block">{c.text}</p>
                    </Link>
                  );
                })}
              </div>
            )}

            {total ? (
              <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {perso.map((m) => (
                  <Link
                    key={m.slug}
                    href={`/personnalisation?modele=${m.id}`}
                    className="group flex flex-col rounded-2xl border border-line bg-panel p-4 transition hover:border-accent"
                  >
                    <div className="grid-bg relative grid aspect-[4/3] place-items-center overflow-hidden rounded-lg border border-line bg-panel-2">
                      <span className="font-mono text-3xl font-semibold tracking-widest text-fg/80 transition-transform duration-500 group-hover:scale-105">EMMA</span>
                      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11.5px] font-medium text-on-accent">
                        <Sparkles size={12} aria-hidden /> À personnaliser
                      </span>
                    </div>
                    <p className="mt-5 font-mono text-[11px] uppercase tracking-wider text-muted">{subcategoryLabel(persoPlaces[m.id].cat, persoPlaces[m.id].sub)}</p>
                    <h3 className="mt-1 text-lg font-medium tracking-tight">{m.name}</h3>
                    <p className="mt-1 flex-1 text-sm text-muted">{m.text}</p>
                    <p className="mt-4 flex items-center justify-between">
                      <span className="font-mono">{formatPrice(m.priceCents)}</span>
                      <span className="text-sm font-medium text-accent">Personnaliser →</span>
                    </p>
                  </Link>
                ))}
                {products.map((p, i) => (
                  <ProductCard key={p.slug} product={p} index={i} showFavorite={showFavorite} />
                ))}
              </div>
            ) : (
              <div className="mt-10 rounded-2xl border border-dashed border-line-strong px-6 py-16 text-center">
                <p className="text-lg font-medium">Rien ici pour l&apos;instant.</p>
                <p className="mt-2 text-sm text-muted">De nouveaux articles arrivent bientôt dans ce rayon. On peut aussi vous le fabriquer sur mesure.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm">
                  <Link href="/demande?type=sur-mesure" className="rounded-lg bg-accent px-4 py-2 font-medium text-on-accent">
                    Demander un devis
                  </Link>
                  <Link href="/boutique" scroll={false} className="rounded-lg border border-line-strong px-4 py-2 hover:border-fg">
                    Voir toute la boutique
                  </Link>
                </div>
              </div>
            )}

            <p className="mt-12 text-center text-sm text-muted">
              Vous ne trouvez pas votre pièce ?{" "}
              <Link href="/demande?type=sur-mesure" className="font-medium text-accent underline-offset-4 hover:underline">
                On la fabrique sur mesure
              </Link>
              .
            </p>
          </div>
        </div>
      </Container>

      {/* Filtres sur téléphone : un panneau qui glisse depuis le bas. */}
      {panel && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filtres">
          <button type="button" aria-label="Fermer" onClick={() => setPanel(false)} className="absolute inset-0 bg-black/60" />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-bg p-6 pb-10">
            <div className="mb-6 flex items-center justify-between">
              <p className="text-lg font-medium">Filtres</p>
              <button type="button" onClick={() => setPanel(false)} aria-label="Fermer" className="-mr-2 p-2">
                <X size={20} />
              </button>
            </div>
            <label className="mb-6 block text-sm">
              <span className="mb-1.5 block text-muted">Trier</span>
              <select value={sort} onChange={(e) => go({ tri: e.target.value || null })} className={`${select} w-full`} style={chevron}>
                {sorts.map((s) => (
                  <option key={s.id || "sel"} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <div onClick={(e) => (e.target as HTMLElement).closest("a") && setPanel(false)}>{sidebar}</div>
            <button type="button" onClick={() => setPanel(false)} className="mt-8 w-full rounded-lg bg-accent py-3 font-medium text-on-accent">
              Voir {total} article{total > 1 ? "s" : ""}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
