import Link from "next/link";
import { Container } from "@/components/ui";
import { LEGAL_UPDATED, legalLinks } from "@/lib/legal";

// Mise en page commune des pages légales : titre, sommaire des autres pages, texte lisible.
export default function LegalPage({ title, current, children }: { title: string; current: string; children: React.ReactNode }) {
  return (
    <Container className="max-w-3xl pb-24 pt-10 sm:pt-16">
      <nav aria-label="Pages légales" className="flex flex-wrap gap-2">
        {legalLinks.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={l.href === current ? "page" : undefined}
            className="rounded-full bg-panel px-4 py-2 text-[15px] font-medium text-muted transition hover:text-fg aria-[current=page]:bg-fg aria-[current=page]:text-bg"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <h1 className="titre mt-8 text-[36px] sm:text-[52px]">{title}</h1>
      <p className="mt-3 text-[16px] text-muted">Dernière mise à jour : {LEGAL_UPDATED}</p>
      <div className="legal mt-10 space-y-4 leading-relaxed text-fg/85 [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-3 [&_h2]:mt-12 [&_h2]:text-[24px] [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-fg [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-fg [&_li]:mt-1 [&_strong]:font-semibold [&_strong]:text-fg [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        {children}
      </div>
    </Container>
  );
}
