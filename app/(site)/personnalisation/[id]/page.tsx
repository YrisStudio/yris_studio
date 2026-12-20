import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import Customizer from "../Customizer";
import { Container, Eyebrow } from "@/components/ui";
import { occasions, persoById, persoProducts } from "@/lib/perso";
import { formatPrice } from "@/lib/site";

// Une page par objet personnalisable, générée depuis lib/perso.ts. Les autres adresses donnent une 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return persoProducts.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = persoById((await params).id);
  if (!p) return { title: "Personnalisation" };
  return { title: p.name, description: `${p.text} Personnalisez-le en direct, à partir de ${formatPrice(p.priceCents)}.` };
}

export default async function PersoProductPage({ params }: { params: Promise<{ id: string }> }) {
  const p = persoById((await params).id);
  if (!p) notFound();
  const occasion = occasions.find((o) => o.id === p.occasion)?.label;
  // Les autres objets de la même occasion, pour passer de l'un à l'autre.
  const siblings = persoProducts.filter((x) => x.occasion === p.occasion);

  return (
    <section className="grid-bg relative overflow-hidden pb-24 pt-8 sm:pt-16">
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-3xl rounded-full bg-fg/[0.05] blur-[140px]" />
      <Container className="relative">
        <Link href="/personnalisation" className="mb-6 inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
          <ChevronLeft size={15} aria-hidden /> Tous les objets personnalisables
        </Link>
        <div className="mb-8 animate-rise sm:mb-10">
          <Eyebrow>{occasion}</Eyebrow>
          <h1 className="mt-5 text-4xl font-medium tracking-tight sm:text-5xl">{p.name}</h1>
          <p className="mt-3 max-w-lg text-[15px] text-muted">
            {p.text} À partir de <span className="text-fg">{formatPrice(p.priceCents)}</span>.
          </p>
          {siblings.length > 1 && (
            <nav aria-label="Autres modèles" className="mt-5 flex flex-wrap gap-2">
              {siblings.map((s) => (
                <Link
                  key={s.id}
                  href={`/personnalisation/${s.id}`}
                  aria-current={s.id === p.id ? "page" : undefined}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                    s.id === p.id ? "border-accent bg-accent/10 text-fg" : "border-line-strong text-muted hover:border-fg/40 hover:text-fg"
                  }`}
                >
                  {s.short} · <span className="font-mono">{formatPrice(s.priceCents)}</span>
                </Link>
              ))}
            </nav>
          )}
        </div>
        <Customizer key={p.id} productId={p.id} />
      </Container>
    </section>
  );
}
