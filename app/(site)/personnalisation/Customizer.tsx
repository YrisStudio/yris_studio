"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Share2, TriangleAlert } from "lucide-react";
import Reassurance from "@/components/Reassurance";
import { loadKit } from "@/components/three/View3D";
import { mainBtn } from "@/components/ui";
import { addToCart, setCartImage, setCartOpen } from "@/lib/cart";
import {
  checkValues,
  defaultValues,
  PERSO_QUOTE,
  persoById,
  persoHref,
  persoPrice,
  persoQuoteHref,
  persoSummary,
  valuesFromHash,
  type PersoValues,
} from "@/lib/perso";
import { setPrenom, usePrenom } from "@/lib/prenom";
import { shortPrice } from "@/lib/site";
import Field from "./Field";
import Stage from "./Stage";

const noHash = () => "";
const watchHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

// `page` : la fiche complète (/personnalisation/[id]) ; sinon l'atelier de l'accueil, un peu plus compact.
export default function Customizer({ productId, page = false }: { productId: string; page?: boolean }) {
  const product = persoById(productId)!;
  const main = product.options.find((o) => o.kind === "text");
  const prenom = usePrenom();
  const router = useRouter();
  // Lien partagé ou « Modifier » du panier : les réglages sont dans l'adresse, après le #.
  const hash = useSyncExternalStore(watchHash, () => (page ? window.location.hash : ""), noHash);
  const [edits, setEdits] = useState<PersoValues>({});
  const [missing, setMissing] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const form = useRef<HTMLDivElement>(null);

  const linked = hash.length > 1 ? valuesFromHash(product, hash) : {};
  const mine: PersoValues = main?.kind === "text" && main.mine && prenom ? { [main.id]: prenom.slice(0, main.max).trimEnd() } : {};
  const values: PersoValues = { ...defaultValues(product), ...mine, ...linked, ...edits };
  const ready = checkValues(product, values), price = persoPrice(product, values);

  const set = (id: string, v: string) => {
    setEdits((prev) => ({ ...prev, [id]: v }));
    setMissing(null);
    setShared(false);
    if (id === main?.id && main.kind === "text" && main.mine) setPrenom(v);
  };

  function add() {
    if (!ready) {
      // On dit ce qui manque et on y amène, plutôt qu'un bouton grisé sans explication.
      const o = product.options.find((x) => (x.kind === "text" && !x.optional && !values[x.id]?.trim()) || (x.kind === "voice" && !values[x.id]));
      setMissing(o?.id ?? null);
      const el = form.current?.querySelector<HTMLElement>(`[data-champ="${o?.id}"]`);
      el?.querySelector<HTMLElement>("[data-voix], input")?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    if (PERSO_QUOTE) {
      router.push(persoQuoteHref(product, ready));
      return;
    }
    addToCart(product.slug, "", 1, ready, { name: product.name, cents: price });
    setCartOpen(true);
    // La photo du panier est prise sur l'objet lui-même, une fois le panneau ouvert.
    setTimeout(async () => {
      const kit = await loadKit(), img = await kit?.rt.snapshot(product, ready, 320);
      if (img) setCartImage(product.slug, ready, img);
    }, 420);
  }

  async function share() {
    const url = new URL(persoHref(product, checkValues(product, values) ?? values), window.location.origin).href;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: `${product.name} · Yris`, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
      }
    } catch {
      // Partage annulé : rien à faire.
    }
  }

  // Sur téléphone, le prix et le bouton restent en bas de l'écran tant que le vrai bouton n'est pas visible.
  const buy = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState(false);
  useEffect(() => {
    let inside = false, near = false;
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        if (e.target === root.current) inside = e.isIntersecting;
        else near = e.isIntersecting || e.boundingClientRect.top < 0;
      }
      setBar(inside && !near);
    }, { rootMargin: "0px 0px -20% 0px" });
    if (root.current) io.observe(root.current);
    if (buy.current) io.observe(buy.current);
    return () => io.disconnect();
  }, []);

  const H = page ? "h1" : "h3";
  const quote = `/demande?type=sur-mesure&perso=${encodeURIComponent(`${product.name} ${persoSummary(product, values)}. Ce que je voudrais en plus : `)}`;

  return (
    <div ref={root} className="lg:grid lg:grid-cols-[1.3fr_1fr] lg:gap-14">
      {/* L'objet : il reste sous les yeux pendant qu'on règle. */}
      <div className="sticky top-16 z-20 -mx-5 sm:-mx-8 lg:top-24 lg:mx-0 lg:self-start">
        <Stage product={product} values={values} className={`h-[42svh] min-h-64 w-full lg:rounded-tile ${page ? "lg:h-[min(720px,calc(100svh-8rem))]" : "lg:h-[min(660px,calc(100svh-8rem))]"}`} />
      </div>

      <div ref={form} className="pt-7 lg:pt-1">
        <div className="flex items-start justify-between gap-4">
          <H className={`titre ${page ? "text-[34px] sm:text-[44px]" : "text-[28px] sm:text-[34px]"}`}>{product.name}</H>
          <button
            type="button"
            onClick={share}
            aria-label={shared ? "Lien copié" : "Envoyer cet objet à quelqu'un"}
            title="Envoyer à quelqu'un"
            className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-panel hover:text-fg focus-visible:outline-3 focus-visible:outline-accent"
          >
            {shared ? <Check size={20} className="text-accent" aria-hidden /> : <Share2 size={20} aria-hidden />}
          </button>
        </div>
        <p className="mt-2 max-w-[46ch] text-muted">{product.text}</p>
        {shared && (
          <p role="status" className="mt-2 text-[15px] text-accent">
            Lien copié : il rouvre l&apos;objet avec vos réglages.
          </p>
        )}

        <div className="mt-8 space-y-8">
          {product.options.map((o) => (
            // Marges de défilement : sur téléphone, le champ s'arrête sous l'objet et au-dessus du bouton d'achat.
            <div key={o.id} data-champ={o.id} className="scroll-mb-28 scroll-mt-[calc(42svh+5.5rem)] lg:scroll-mt-28">
              <Field
                o={o}
                value={values[o.id] ?? ""}
                values={values}
                onChange={(v) => set(o.id, v)}
                big={o.id === main?.id && main.kind === "text" && !main.optional}
                error={missing === o.id}
                tint={product.preview.base}
              />
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-line pt-7">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="titre text-[34px] tabular-nums" aria-live="polite">
              {PERSO_QUOTE ? "Votre prix sous 48 h" : shortPrice(price)}
            </p>
            {product.without && <p className="text-[16px] text-muted">{product.without}</p>}
          </div>
          <div ref={buy} className="mt-4">
            <button type="button" onClick={add} className={`${mainBtn} h-15 w-full text-[18px]`}>
              {PERSO_QUOTE ? "Recevoir mon devis gratuit" : "Ajouter au panier"}
            </button>
          </div>
          {product.warn && (
            <p className="mt-4 flex items-start gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-[16px] text-amber-950">
              <TriangleAlert size={20} className="mt-0.5 shrink-0" aria-hidden /> {product.warn}
            </p>
          )}
          <div className="mt-6">
            <Reassurance perso />
          </div>
          <details className="group mt-7 border-t border-line pt-5" open={page}>
            <summary className="rond flex list-none items-center justify-between font-semibold">
              Taille et détails
              <span className="text-2xl font-normal leading-none text-muted transition-transform group-open:rotate-45" aria-hidden>
                +
              </span>
            </summary>
            <dl className="mt-4 space-y-3 text-[16px]">
              {product.specs.map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4">
                  <dt className="text-muted">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </details>
          <p className="mt-6 text-[16px] text-muted">
            Un logo, une autre taille, dix exemplaires différents ?{" "}
            {PERSO_QUOTE ? (
              "Écrivez-le dans votre demande, à l'étape suivante."
            ) : (
              <Link href={quote} className="font-medium text-accent underline-offset-4 hover:underline">
                Demandez un devis gratuit
              </Link>
            )}
          </p>
        </div>
      </div>

      <div
        aria-hidden={!bar}
        inert={!bar}
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl transition-transform duration-300 lg:hidden ${bar ? "" : "translate-y-full"}`}
      >
        <div className="mx-auto flex max-w-xl items-center gap-4">
          {!PERSO_QUOTE && <span className="titre text-[24px] tabular-nums">{shortPrice(price)}</span>}
          <button type="button" onClick={add} className={`${mainBtn} flex-1`}>
            {PERSO_QUOTE ? "Recevoir mon devis gratuit" : "Ajouter au panier"}
          </button>
        </div>
      </div>
    </div>
  );
}
