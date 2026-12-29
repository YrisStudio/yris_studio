"use client";

import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { useToday } from "@/components/Delivery";
import PersoThumb, { useNamed } from "@/components/PersoThumb";
import ObjectView from "@/components/three/ObjectView";
import { mainBtn } from "@/components/ui";
import { longDay, plus, shortDay } from "@/lib/dates";
import { nextMoments, type NextMoment } from "@/lib/moments";
import { fromPrice, PERSO_QUOTE, persoById, persoHref, persoImage, type PersoProduct } from "@/lib/perso";
import { site } from "@/lib/site";

// Rappel à glisser dans l'agenda du visiteur : deux jours avant la dernière date pour commander.
function reminder(m: NextMoment) {
  const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
  const at = plus(m.before, m.left > 2 ? -2 : 0);
  const text = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Yris Studio//FR", "BEGIN:VEVENT",
    `UID:${m.id}-${day(m.date)}@yris-studio.com`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`,
    `DTSTART;VALUE=DATE:${day(at)}`, `DTEND;VALUE=DATE:${day(plus(at, 1))}`,
    `SUMMARY:${m.short} : commander le cadeau`,
    `DESCRIPTION:Dernier jour pour le recevoir à temps : ${longDay(m.before)}. ${site.url}/personnalisation/${m.products[0]}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${m.short}`, "TRIGGER:PT9H", "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  a.download = `${m.id}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// L'objet du prochain grand jour, vivant : les prénoms croisés se retournent, le cœur se balance.
function Live({ product }: { product: PersoProduct }) {
  const { values } = useNamed(product);
  return (
    <ObjectView
      product={product}
      values={values}
      label={product.name}
      idle
      className="h-[260px] w-full sm:h-[340px] lg:h-full lg:min-h-[300px]"
      // eslint-disable-next-line @next/next/no-img-element -- image fixe déjà optimisée, le temps que la 3D arrive
      poster={<img src={persoImage(product)} alt="" loading="lazy" className="size-full object-contain" />}
    />
  );
}

function Card({ m, big }: { m: NextMoment; big: boolean }) {
  const product = persoById(m.products[0])!;
  return (
    <article className={`flex flex-col overflow-hidden rounded-tile bg-panel ${big ? "lg:row-span-2" : "!flex-row items-center"}`}>
      {big ? (
        <div className="order-2 min-h-0 flex-1">
          <Live product={product} />
        </div>
      ) : (
        <div className="order-2 w-[34%] shrink-0 sm:w-2/5">
          <PersoThumb product={product} live={false} className="mx-auto aspect-square w-full max-w-[250px] max-sm:-ml-3" />
        </div>
      )}
      <div className={`order-1 p-6 sm:p-7 ${big ? "" : "flex flex-1 flex-col self-stretch max-sm:pr-0"}`}>
        <p className="text-[16px] text-muted">
          {big ? longDay(m.date).replace(/^./, (c) => c.toUpperCase()) : shortDay(m.date)}, dans {m.days} jours
        </p>
        <h3 className={`titre mt-1.5 ${big ? "text-[34px] sm:text-[44px]" : "text-[26px]"}`}>{m.short}</h3>
        <p className={`mt-2 max-w-[40ch] text-muted ${big ? "" : "text-[16px]"}`}>
          {m.title}. <span className={big ? "" : "max-sm:hidden"}>{m.text}</span>
        </p>
        <p className={`mt-4 text-[16px] ${big ? "" : "mt-auto pt-4"}`}>
          {PERSO_QUOTE ? "Demandez votre devis" : "Commandez"} avant le <strong className="font-semibold">{longDay(m.before)}</strong> pour le recevoir à temps.
        </p>
        <div className={`mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 ${big ? "" : "max-sm:-ml-1"}`}>
          <Link href={persoHref(product)} className={big ? mainBtn : "rond rounded-full bg-lift px-5 py-2.5 text-[16px] font-semibold transition hover:bg-fg hover:text-bg"}>
            {PERSO_QUOTE ? `Créer : ${product.short}` : `${product.short}, ${fromPrice(product)}`}
          </Link>
          <button type="button" onClick={() => reminder(m)} className="rond inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[16px] font-medium text-muted transition hover:text-fg focus-visible:outline-3 focus-visible:outline-accent">
            <CalendarPlus size={18} aria-hidden /> Me le rappeler
          </button>
        </div>
      </div>
    </article>
  );
}

// Les trois prochains grands jours qu'on peut encore tenir.
export default function Moments() {
  const day = useToday();
  const next = day ? nextMoments(3, new Date(day)) : [];
  return (
    <div className="grid min-h-[560px] gap-4 sm:gap-5 lg:grid-cols-2">
      {next.map((m, i) => (
        <Card key={m.id} m={m} big={i === 0} />
      ))}
    </div>
  );
}
