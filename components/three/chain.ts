// Chaîne prénom : un maillon par lettre, imprimés d'un seul tenant et déjà articulés.
// Chaque maillon porte une languette percée d'un trou conique ; le maillon du dessous la retient avec un
// pivot conique, plus large en bas qu'en haut : la languette tourne mais ne peut pas sortir.
import * as THREE from "three";
import type { Face } from "./font";
import type { Built, Part } from "./models";
import { ellipse, extrude, heart, hole, lathe, paw, rounded, star, word } from "./shapes";

export const LINK = {
  size: 15, // côté d'un maillon
  corner: 6,
  thick: 5,
  pitch: 16.2, // d'un maillon au suivant
  joint: 4.1, // hauteur de l'axe au-dessus du centre du maillon qui porte le pivot
  play: 0.5, // jeu entre deux pièces mobiles
};
const TONGUE = 2.2, ROOF = TONGUE + LINK.play; // dessus de la languette, dessous du toit qui la recouvre
const LOOP_R = 5.6, LOOP_Y = LINK.joint + 4.6 + LOOP_R; // boucle d'attache, au-dessus du premier maillon

const up = (profile: [number, number][], x: number, y: number) => lathe(profile, 48).rotateX(Math.PI / 2).translate(x, y, 0);

// Languette sous une pièce dont le bord bas est à la hauteur `edge` : bras court et anneau conique.
function tongue(edge: number) {
  const cy = edge - 4.6;
  return [
    up([[3.2, 0], [5, 0], [5, TONGUE], [1.9, TONGUE], [3.2, 0]], 0, cy),
    extrude(rounded(5.2, 2.05, 0.2, 0, edge - 0.625), TONGUE),
  ];
}

// Corps d'un maillon : bas évidé en U autour de la languette du dessus, puis un toit plein.
function body() {
  const h = LINK.size / 2, r = LINK.corner, c = h - r, w = 5 + LINK.play, a = Math.acos((w - c) / r);
  const u = new THREE.Shape();
  u.moveTo(w, c + Math.sin(a) * r);
  u.absarc(c, c, r, a, 0, true);
  u.absarc(c, -c, r, 0, -Math.PI / 2, true);
  u.absarc(-c, -c, r, -Math.PI / 2, -Math.PI, true);
  u.absarc(-c, c, r, Math.PI, Math.PI - a, true);
  u.lineTo(-w, LINK.joint);
  u.absarc(0, LINK.joint, w, Math.PI, Math.PI * 2, false);
  u.closePath();
  return [
    extrude(u, ROOF + 0.3),
    extrude(rounded(LINK.size, LINK.size, r), LINK.thick - ROOF, { z: ROOF, bevel: 0.7 }),
    up([[0, 0], [2.7, 0], [1.4, TONGUE], [1.4, ROOF + 0.3], [0, ROOF + 0.3]], 0, LINK.joint),
  ];
}

// Un maillon et ses pièces, dans son propre repère (centre du maillon en 0).
// `pivot` : axe du haut ; `next` : distance jusqu'à l'axe du maillon suivant.
export type Link = { parts: Part[]; y: number; pivot: number; next: number };

// Corps, boucle et languettes ne changent jamais : construits une fois, partagés par toutes les chaînes.
let blank: { body: THREE.BufferGeometry[]; tongue: THREE.BufferGeometry[]; loop: THREE.BufferGeometry[] } | null = null;
function pieces() {
  if (blank) return blank;
  const loop = ellipse(0, 0, LOOP_R, LOOP_R);
  loop.holes.push(hole(0, 0.6, 2.6));
  blank = { body: body(), tongue: tongue(-LINK.size / 2), loop: [extrude(loop, LINK.thick, { bevel: 0.7, curve: 24 }), ...tongue(-LOOP_R)] };
  for (const g of [...blank.body, ...blank.tongue, ...blank.loop]) g.userData.shared = true;
  return blank;
}

export function buildChain(face: Face, text: string, end: string): Built {
  const letters = [...text.toUpperCase().replace(/\s+/g, "")].filter((c) => face.glyphs[c]);
  const cells: { ch?: string; sign?: string }[] = letters.map((ch) => ({ ch }));
  if (end !== "rien" || !cells.length) cells.push({ sign: end === "rien" ? "coeur" : end });
  const z = LINK.thick, depth = 1.4, { body: shell, tongue: tail, loop } = pieces();
  const solid = (geo: THREE.BufferGeometry): Part => ({ geo, color: "base", name: "Chaine" });

  const links: Link[] = [{ y: LOOP_Y, pivot: 3.2, next: 3.2 + LOOP_R + 4.6, parts: loop.map(solid) }];
  cells.forEach((cell, i) => {
    const parts = shell.map(solid);
    if (i < cells.length - 1) parts.push(...tail.map(solid));
    let geo: THREE.BufferGeometry;
    if (cell.ch) {
      const cap = (12.5 * face.capHeight) / face.resolution;
      const t = word(face, cell.ch, 12.5, depth, { maxW: 10.6, z });
      // Avec un accent, la lettre se resserre un peu pour rester dans le maillon.
      geo = t.h > cap * 1.12 ? t.geo.scale(0.86, 0.86, 1) : t.geo;
    } else {
      const sign =
        cell.sign === "etoile" ? star(5.6, 0, -0.3, 0.52, 0.35) : cell.sign === "patte" ? paw("chat", 0.205, 0, -0.6) : heart(10.4, 0, -0.1);
      geo = extrude(sign, depth, { z, bevel: 0.35, curve: 14 });
    }
    parts.push({ geo, color: "letters", name: "Chaine" });
    links.push({ y: -i * LINK.pitch, pivot: LINK.joint, next: LINK.pitch, parts });
  });

  const lay = () => links.flatMap((l) => l.parts.map((p) => ({ ...p, geo: p.geo.clone().translate(0, l.y, 0) })));
  const top = LOOP_Y + LOOP_R, bottom = links[links.length - 1].y - LINK.size / 2;
  return { parts: [], links, w: LINK.size, h: Math.round(top - bottom), d: LINK.thick + depth, flat: true, print: lay };
}
