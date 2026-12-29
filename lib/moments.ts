// Les grands jours de l'année : vraies dates, calculées, avec le dernier jour pour commander à temps.
// L'accueil met en avant le prochain qu'on peut encore tenir.

import { day, daysBetween, easter, orderBefore, plus, today } from "@/lib/dates";
import { PERSO_LEAD_DAYS, PERSO_QUOTE, QUOTE_DAYS } from "@/lib/perso";

export type Confetti = "coeur" | "fleur" | "oeuf" | "etoile" | "crayon" | "citrouille" | "flocon";

export type Moment = {
  id: string;
  name: string; // « la Saint-Valentin »
  short: string; // « Saint-Valentin »
  title: string;
  text: string;
  products: string[]; // objets proposés (identifiants de lib/perso.ts), le premier est mis en avant
  shape: Confetti; // petits objets imprimés qui tombent dans la scène
  tints: string[];
  on: (year: number) => Date;
};

// n-ième dimanche du mois (n négatif : en partant de la fin).
function sunday(y: number, m: number, n: number) {
  if (n > 0) {
    const d = day(y, m, 1);
    return plus(d, ((7 - d.getUTCDay()) % 7) + (n - 1) * 7);
  }
  const d = plus(day(y, m + 1, 1), -1);
  return plus(d, -d.getUTCDay() + (n + 1) * 7);
}

export const moments: Moment[] = [
  {
    id: "saint-valentin",
    name: "la Saint-Valentin",
    short: "Saint-Valentin",
    title: "Deux prénoms, un seul objet",
    text: "D'un côté on lit le vôtre, de l'autre le sien.",
    products: ["prenoms-croises", "coeur-duo", "voix"],
    shape: "coeur",
    tints: ["#d62828", "#ec4899", "#f2f2ee"],
    on: (y) => day(y, 2, 14),
  },
  {
    id: "grands-meres",
    name: "la fête des grands-mères",
    short: "Fête des grands-mères",
    title: "La voix des petits, dans un vase",
    text: "Quelques mots enregistrés, et leur forme reste sur la table du salon.",
    products: ["voix", "photophore", "pot"],
    shape: "fleur",
    tints: ["#7c3aed", "#ec4899", "#f4c430"],
    on: (y) => sunday(y, 3, 1),
  },
  {
    id: "paques",
    name: "Pâques",
    short: "Pâques",
    title: "Un cadeau qui ne fond pas",
    text: "Une chaîne à son prénom, à cacher dans le jardin.",
    products: ["chaine", "patte-chat", "plaque-porte"],
    shape: "oeuf",
    tints: ["#f4c430", "#22a04b", "#ec4899", "#2563eb"],
    on: easter,
  },
  {
    id: "meres",
    name: "la fête des mères",
    short: "Fête des mères",
    title: "« Je t'aime maman », en vase",
    text: "Enregistrez vos enfants : leur voix devient un objet qu'elle gardera.",
    products: ["voix", "photophore", "prenoms-croises"],
    shape: "fleur",
    tints: ["#ec4899", "#d62828", "#f2f2ee"],
    // Dernier dimanche de mai, ou premier de juin quand la Pentecôte tombe ce jour-là.
    on: (y) => {
      const d = sunday(y, 5, -1);
      return daysBetween(easter(y), d) === 49 ? plus(d, 7) : d;
    },
  },
  {
    id: "peres",
    name: "la fête des pères",
    short: "Fête des pères",
    title: "Son bureau, à son nom",
    text: "Un pot à crayons dont vous réglez le motif vous-même.",
    products: ["pot", "chaine", "plaque"],
    shape: "etoile",
    tints: ["#2563eb", "#22a04b", "#f4c430"],
    on: (y) => sunday(y, 6, 3),
  },
  {
    id: "rentree",
    name: "la rentrée",
    short: "Rentrée",
    title: "Impossible à confondre",
    text: "Une chaîne pour le cartable, un pot pour le bureau, le même prénom partout.",
    products: ["chaine", "pot", "plaque"],
    shape: "crayon",
    tints: ["#2563eb", "#f77f00", "#22a04b", "#f4c430"],
    on: (y) => day(y, 9, 1),
  },
  {
    id: "halloween",
    name: "Halloween",
    short: "Halloween",
    title: "Un prénom qui apparaît dans le noir",
    text: "Le photophore est tout blanc, jusqu'à ce qu'on éteigne la lumière.",
    products: ["photophore", "patte-chat", "chaine"],
    shape: "citrouille",
    tints: ["#f77f00", "#1c1c1c", "#7c3aed"],
    on: (y) => day(y, 10, 31),
  },
  {
    id: "noel",
    name: "Noël",
    short: "Noël",
    title: "Le cadeau que personne d'autre n'aura",
    text: "Un prénom, deux couleurs, et l'objet est unique.",
    products: ["photophore", "voix", "chaine"],
    shape: "flocon",
    tints: ["#f2f2ee", "#d62828", "#22a04b"],
    on: (y) => day(y, 12, 25),
  },
];

export type NextMoment = Moment & { date: Date; before: Date; days: number; left: number };

// Les prochains grands jours qu'on peut encore tenir, du plus proche au plus lointain.
export function nextMoments(count: number, from = today()): NextMoment[] {
  const y = from.getUTCFullYear();
  return [y, y + 1]
    .flatMap((yy) => moments.map((m) => ({ ...m, date: m.on(yy) })))
    .map((m) => {
      const before = orderBefore(m.date, PERSO_LEAD_DAYS + (PERSO_QUOTE ? QUOTE_DAYS : 0));
      return { ...m, before, days: daysBetween(from, m.date), left: daysBetween(from, before) };
    })
    .filter((m) => m.left >= 0)
    .sort((a, b) => a.days - b.days)
    .slice(0, count);
}
