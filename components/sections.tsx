import Link from "next/link";
import { CategoryGlyph, StepPrint, StepQuote, StepUpload } from "@/components/Art";
import { ScrollWords, Spotlight } from "@/components/motion";
import { Container, Eyebrow, Mono, PrimaryLink, SecondaryLink, SectionTitle } from "@/components/ui";
import FavoriteButton from "@/components/FavoriteButton";
import { categoryLabel, faq, formatPrice, steps, type Product } from "@/lib/site";

// Délai d'apparition en cascade pour une liste d'éléments.
export const stagger = (i: number, step = 90) => ({ "--d": `${i * step}ms` }) as React.CSSProperties;

export function ProductCard({
  product,
  index = 0,
  favorite = false,
  showFavorite = true,
}: {
  product: Product;
  index?: number;
  favorite?: boolean;
  showFavorite?: boolean;
}) {
  const onQuote = product.priceCents === null;
  return (
    <div data-reveal style={stagger(index % 3)}>
      <Spotlight className="flex h-full flex-col p-4">
        <div className="relative">
          <Link href={`/boutique/${product.slug}`} aria-label={product.name} className="block overflow-hidden rounded-lg">
            {product.photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- photo hébergée sur Supabase Storage
              <img
                src={product.photos[0]}
                alt=""
                loading="lazy"
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            ) : (
              <CategoryGlyph
                category={product.category}
                className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.02]"
              />
            )}
          </Link>
          {product.stockQty > 0 && product.priceCents !== null && (
            <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11.5px] font-medium text-neutral-900 shadow-sm">
              En stock · expédié sous 24 h
            </span>
          )}
          {showFavorite && (
            <div className="absolute right-3 top-3">
              <FavoriteButton slug={product.slug} name={product.name} initial={favorite} />
            </div>
          )}
        </div>
        <Mono className="mt-5">
          {categoryLabel(product.category)}
        </Mono>
        <h3 className="mt-1 text-lg font-medium tracking-tight">
          <Link href={`/boutique/${product.slug}`} className="hover:underline hover:underline-offset-4">
            {product.name}
          </Link>
        </h3>
        <p className="mt-2 flex-1 text-sm text-muted">{product.text}</p>
        <div className="relative mt-5 flex items-center justify-between">
          <span className={`font-mono text-sm ${onQuote ? "text-muted" : "text-fg"}`}>{formatPrice(product.priceCents)}</span>
          <Link
            href={onQuote ? `/demande?type=sur-mesure&article=${product.slug}` : `/boutique/${product.slug}`}
            className="rounded-lg border border-line-strong bg-panel-2 px-3.5 py-1.5 text-sm transition-colors hover:border-accent hover:bg-accent hover:text-on-accent"
          >
            {onQuote ? "Demander un devis" : "Choisir"}
          </Link>
        </div>
      </Spotlight>
    </div>
  );
}

export function FilesMarquee() {
  const items = [".stl", ".3mf", ".obj", ".step", "Photo", "Mesures", "Croquis"];
  return (
    <div className="border-y border-line py-10">
      <p className="mb-7 text-center font-mono text-[11px] uppercase tracking-wider text-muted">
        Fichiers et infos acceptés
      </p>
      <div className="marquee overflow-hidden">
        <div className="marquee-track flex w-max">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
              {[...items, ...items].map((item, i) => (
                <span
                  key={i}
                  className={`px-10 tracking-tight text-fg/35 transition-colors hover:text-fg ${
                    item.startsWith(".") ? "font-mono text-xl" : "text-3xl font-medium"
                  }`}
                >
                  {item}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Manifesto() {
  return (
    <section className="theme-light py-32">
      <Container className="max-w-[900px]">
        <Mono className="mb-8 block text-accent">Notre atelier</Mono>
        <ScrollWords
          className="text-3xl font-medium leading-[1.25] tracking-tight sm:text-5xl"
          text="On imprime les pièces qu'on ne trouve plus, celles qui n'existent pas encore, et tout ce qui se trouve entre les deux. Avec une imprimante, du soin, et un peu d'obstination."
        />
      </Container>
    </section>
  );
}

const stepArt = [StepUpload, StepQuote, StepPrint];

export function HowItWorks() {
  return (
    <section id="fonctionnement" className="theme-light grid-bg border-t border-line py-28">
      <Container>
        <div data-reveal>
          <SectionTitle
            eyebrow="Comment ça marche"
            title={<>De l&apos;idée à la pièce, en 3 étapes.</>}
            intro="Vous envoyez, on chiffre, on imprime. Vous gardez la main à chaque étape."
          />
        </div>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => {
            const Art = stepArt[i];
            return (
              <li key={s.title} data-reveal style={stagger(i, 150)}>
                <Spotlight className="h-full p-6">
                  <div className="flex h-44 flex-col justify-center">
                    <Art />
                  </div>
                  <span className="mt-8 block font-mono text-[11px] uppercase tracking-wider text-accent">
                    Étape 0{i + 1}
                  </span>
                  <h3 className="mt-2 text-lg font-medium tracking-tight">{s.title}</h3>
                  <p className="mt-2 text-sm text-muted">{s.text}</p>
                </Spotlight>
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}

export function Faq({ items = faq, title = "Questions fréquentes." }: { items?: readonly { q: string; a: string }[]; title?: string }) {
  return (
    <section className="theme-light py-28">
      <Container className="max-w-[760px]">
        <div data-reveal>
          <SectionTitle eyebrow="FAQ" title={title} />
        </div>
        {/* Accordéon daisyUI : un seul élément ouvert à la fois (même name), contenu trouvable avec Ctrl+F. */}
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={item.q} data-reveal style={stagger(i, 70)}>
              <details name="faq" className="faq-item collapse collapse-plus">
                <summary className="collapse-title">{item.q}</summary>
                <div className="collapse-content">
                  <p>{item.a}</p>
                </div>
              </details>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

type Cta = { href: string; label: string };

export function FinalCta({
  title = "Une pièce en tête ?",
  text = "Envoyez-nous un fichier, une photo ou quelques mots. Réponse sous 48 heures.",
  primary = { href: "/demande", label: "Demander un devis" },
  secondary = { href: "/boutique", label: "Voir la boutique" },
}: { title?: string; text?: string; primary?: Cta; secondary?: Cta }) {
  return (
    // Le fond blanc derrière laisse voir l'arrondi des coins du haut.
    <div className="theme-light">
      <section className="theme-dark grid-bg relative overflow-hidden rounded-t-[2.5rem] py-32 text-center sm:rounded-t-[3.5rem]">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-72 max-w-3xl animate-pulse rounded-full bg-fg/[0.05] blur-[120px] [animation-duration:5s]" />
        <Container className="relative" >
          <div data-reveal>
            <Eyebrow>Devis gratuit</Eyebrow>
            <h2 className="mx-auto mt-5 max-w-xl text-[40px] font-medium leading-[1.05] tracking-tight sm:text-6xl">
              {title}
            </h2>
            <p className="mx-auto mt-5 max-w-md text-[15px] text-muted">
              {text}
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <PrimaryLink href={primary.href}>{primary.label}</PrimaryLink>
              <SecondaryLink href={secondary.href}>{secondary.label}</SecondaryLink>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
