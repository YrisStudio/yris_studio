// Formes des objets personnalisables, en millimètres. Le même calcul sert à l'aperçu du client
// et au fichier d'impression de l'atelier (export3mf.ts) : ce qu'on voit est ce qu'on imprime.
import * as THREE from "three";
import type { PersoModel, PersoValues } from "@/lib/perso";
import type { Face } from "./font";
import { ellipse, extrude, heart, hole, lathe, paw, rounded, star, word, wrap, type Paw } from "./shapes";
import { buildChain, type Link } from "./chain";
import { buildCrossed } from "./crossed";
import { buildPot } from "./pot";
import { buildLantern } from "./lantern";
import { buildVoice } from "./voice";

export type ModelInput = { model: PersoModel; text: string; text2: string; note: string; shape: string; size: string; values: PersoValues };
export type Color = "base" | "letters" | "skin";
export type Part = { geo: THREE.BufferGeometry; color: Color; name?: string };
export type Built = {
  parts: Part[];
  w: number; // cotes affichées au client
  h: number;
  d?: number;
  // À plat : la pièce est imprimée couchée (z vers le haut) et montrée de face. Sinon elle est debout, y vers le haut.
  flat: boolean;
  // Pièces posées sur le plateau (z vers le haut) quand elles diffèrent de l'aperçu.
  print?: () => Part[];
  // Chaîne : les maillons, chacun dans son repère.
  links?: Link[];
};

// Diamètre et hauteur extérieurs du corps de l'urne (parois de 3 mm).
const URNS: Record<string, { r: number; h: number }> = { s: { r: 34, h: 80 }, m: { r: 46, h: 105 }, l: { r: 58, h: 125 } };
const EDGE = 0.6; // arête adoucie des plaques

export function buildModel(face: Face, i: ModelInput): Built {
  switch (i.model) {
    case "chaine":
      return buildChain(face, i.text, i.shape);
    case "croises":
      return buildCrossed(face, i.text, i.text2, i.note, i.size);
    case "pot":
      return buildPot(face, i.text, i.shape, Number(i.values.torsion ?? 45), Number(i.values.relief ?? 60));
    case "photophore":
      return buildLantern(face, i.text, i.shape);
    case "voix":
      return buildVoice(face, i.values.voix ?? "", i.text, i.shape, i.size);
  }

  const parts: Part[] = [];
  const base = (geo: THREE.BufferGeometry) => parts.push({ geo, color: "base" });
  const top = (geo: THREE.BufferGeometry) => parts.push({ geo, color: "letters" });

  switch (i.model) {
    case "porte-cles": {
      const ring = 11;
      const t = word(face, i.text, 14, 2.4, { cx: ring / 2, z: 3 });
      const w = t.w + 12 + ring, h = Math.max(t.h + 11, 19);
      const plate = rounded(w, h, 7);
      plate.holes.push(hole(-w / 2 + 6.8, 0, 2.6));
      base(extrude(plate, 3, { bevel: EDGE }));
      top(t.geo);
      return { parts, w, h, flat: true };
    }

    case "plaque": {
      const t = word(face, i.text, 16, 5, { both: true });
      const w = t.w + 12;
      base(extrude(rounded(w, 18, 5), 4, { bevel: EDGE }).rotateX(-Math.PI / 2));
      top(t.geo.translate(0, 3.6 + t.h / 2, -2.5));
      return { parts, w, h: t.h + 3.6, d: 18, flat: false };
    }

    // Patte en relief, prénom sur un bandeau dessous. Le porte-clés est la même pièce, réduite.
    case "patte": {
      const kind: Paw = i.shape === "chat" ? "chat" : "chien";
      const key = i.size === "porte-cles";
      const t = word(face, i.text, 14, 2.4, { maxW: 110, cy: -36, z: 3 });
      const barW = Math.max(t.w + 16, 58);
      const topY = kind === "chien" ? 51 : 40;
      // Le bloc central relie solidement la patte au bandeau.
      base(extrude([...paw(kind, 1, 0, 0, 4.5), rounded(40, 18, 3, 0, -24), rounded(barW, 23, 11.5, 0, -36)], 3, { bevel: EDGE, curve: 14 }));
      if (key) {
        const tab = ellipse(0, topY + 2, 8, 8);
        tab.holes.push(hole(0, topY + 4, 3.6));
        base(extrude([tab, rounded(11, 14, 3, 0, topY - 12)], 3, { bevel: EDGE, curve: 14 }));
      }
      top(extrude(paw(kind), 2, { z: 3, bevel: 0.7, curve: 14 }));
      top(t.geo);
      const k = key ? 0.55 : 1;
      if (key) parts.forEach((p) => p.geo.scale(k, k, 1));
      return { parts, w: Math.max(barW, 78) * k, h: (topY + 48 + (key ? 10 : 0)) * k, flat: true };
    }

    // Médaille de collier : prénom devant, numéro au dos (à fleur, dans la deuxième couleur).
    case "medaille": {
      let w: number, h: number, t;
      const tabbed = (y: number) => {
        const tab = ellipse(0, y, 5, 5);
        tab.holes.push(hole(0, y + 0.8, 2.3));
        base(extrude(tab, 3, { bevel: 0.4 }));
      };
      if (i.shape === "os") {
        t = word(face, i.text, 9, 1.4, { maxW: 44, z: 3 });
        const half = Math.max(t.w, 16) / 2 + 3;
        base(extrude([rounded(half * 2, 15, 3), ...[1, -1].flatMap((sx) => [1, -1].map((sy) => ellipse(sx * half, sy * 5.6, 7, 7)))], 3, { bevel: 0.4 }));
        tabbed(10.5);
        w = half * 2 + 14;
        h = 28;
      } else if (i.shape === "coeur") {
        t = word(face, i.text, 9, 1.4, { maxW: 30, cy: 3, z: 3 });
        base(extrude(heart(42), 3, { bevel: 0.4, curve: 16 }));
        tabbed(15);
        w = 42;
        h = 40;
      } else {
        t = word(face, i.text, 9, 1.4, { maxW: 28, z: 3 });
        base(extrude(ellipse(0, 0, 18, 18), 3, { bevel: 0.4, curve: 24 }));
        tabbed(20.5);
        w = 36;
        h = 43;
      }
      top(t.geo);
      if (i.note) top(word(face, i.note, 5, 0.45, { maxW: w * 0.72, bevel: 0 }).geo.rotateY(Math.PI).translate(0, i.shape === "coeur" ? 3 : 0, 0.4));
      return { parts, w, h, flat: true };
    }

    // Plaque de porte : nuage, cœur ou étoile.
    case "porte": {
      let w: number, h: number;
      if (i.shape === "coeur") {
        base(extrude(heart(150), 4, { bevel: 1, curve: 24 }));
        top(word(face, i.text, 28, 2.4, { maxW: 112, cy: 12, z: 4, bevel: 0.6 }).geo);
        w = 150;
        h = 134;
      } else if (i.shape === "etoile") {
        const t = word(face, i.text, 26, 2.4, { maxW: 126, cy: -4, z: 6, bevel: 0.6 });
        w = Math.max(150, t.w + 24);
        h = 143;
        base(extrude(star(79, 0, 0, 0.56, 0.3), 4, { bevel: 1 }));
        base(extrude(rounded(t.w + 24, 42, 21, 0, -4), 6, { bevel: 1 }));
        top(t.geo);
      } else {
        const t = word(face, i.text, 30, 2.4, { maxW: 130, cy: -4, z: 4, bevel: 0.6 });
        const half = Math.max(t.w / 2, 46);
        base(
          extrude(
            [
              rounded(half * 2, 56, 10, 0, -8),
              ellipse(-half, -10, 26, 26),
              ellipse(half, -12, 24, 24),
              ellipse(-half * 0.42, 20, 31, 31),
              ellipse(half * 0.46, 13, 29, 29),
            ],
            4,
            { bevel: 1, curve: 24 },
          ),
        );
        top(t.geo);
        w = half * 2 + 50;
        h = 87;
      }
      return { parts, w, h, flat: true };
    }

    // Cœur debout, emboîté dans la fente de son socle : deux prénoms et une date.
    case "duo": {
      const cy = 52, T = 6;
      const foot = rounded(18, 12, 1, 0, 6);
      const plate = rounded(84, 30, 8);
      const slot = new THREE.Path();
      slot.moveTo(-9.3, -3.3);
      slot.lineTo(-9.3, 3.3);
      slot.lineTo(9.3, 3.3);
      slot.lineTo(9.3, -3.3);
      slot.closePath();
      plate.holes.push(slot);
      const front = () => {
        const g = [
          word(face, i.text, 13, 2, { maxW: 76, cy: cy + 20, z: T }).geo,
          word(face, "&", 10, 2, { cy: cy + 3, z: T }).geo,
          word(face, i.text2, 13, 2, { maxW: 62, cy: cy - 13, z: T }).geo,
        ];
        if (i.note) g.push(word(face, i.note, 6.5, 1.6, { maxW: 32, cy: cy - 29, z: T }).geo);
        return g;
      };
      const body = () => extrude([heart(110, 0, cy), foot], T, { bevel: 0.8, curve: 24 });
      const stand = () => extrude(plate, 8, { bevel: 1 });
      base(body().translate(0, 0, -T / 2));
      base(stand().rotateX(-Math.PI / 2));
      front().forEach((g) => top(g.translate(0, 0, -T / 2)));
      return {
        parts,
        w: 110,
        h: 102,
        d: 30,
        flat: false,
        print: () => [
          { geo: body(), color: "base", name: "Coeur" },
          ...front().map((geo) => ({ geo, color: "letters" as const, name: "Coeur" })),
          { geo: stand().translate(0, -28, 0), color: "base", name: "Socle" },
        ],
      };
    }

    // Urne pour animal : corps creux, couvercle emboîté, motif et texte en relief autour du corps.
    case "urne": {
      const { r, h: H } = URNS[i.size] ?? URNS.m;
      const k = r / 46, dome = 17 * k, kr = 6.5 * k, ky = 5.8 + dome + kr * 0.75;
      const body = () =>
        lathe([
          [0, 0], [r + 2, 0], [r + 3, 1], [r + 3, 4 * k], [r + 1.5, 6.5 * k], [r, 9 * k], [r, H - 0.6], [r - 0.6, H],
          [r - 3, H], [r - 3, 3], [0, 3],
        ]);
      const lid = () => {
        const p: [number, number][] = [[0, -6], [r - 3.8, -6], [r - 3.3, -5.4], [r - 3.3, 0], [r + 1.8, 0], [r + 3, 1.2], [r + 3, 4.4], [r + 1.6, 5.8]];
        for (let a = 5; a <= 80; a += 5) p.push([Math.cos((a * Math.PI) / 180) * r, 5.8 + Math.sin((a * Math.PI) / 180) * dome]);
        for (let a = -50; a <= 90; a += 10) p.push([Math.max(Math.cos((a * Math.PI) / 180) * kr, 0), ky + Math.sin((a * Math.PI) / 180) * kr]);
        return lathe(p);
      };
      const cy = H * 0.53;
      const relief = () => {
        const motif = i.shape === "coeur" ? [heart(38 * k, 0, cy + 24 * k)] : paw(i.shape === "chat" ? "chat" : "chien", 0.58 * k, 0, cy + 20 * k);
        const g = [
          wrap(extrude(motif, 2.2, { z: -0.6, bevel: 0.4, curve: 12 }), r),
          wrap(word(face, i.text, 16 * k, 2.4, { maxW: r * 1.4, cy: cy - 11 * k, z: -0.6 }).geo, r),
        ];
        if (i.note) g.push(wrap(word(face, i.note, 7 * k, 2, { maxW: r * 1.3, cy: cy - 31 * k, z: -0.6 }).geo, r));
        return g;
      };
      base(body());
      base(lid().translate(0, H + 0.4, 0));
      relief().forEach(top);
      const up = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2);
      return {
        parts,
        w: r * 2 + 6,
        h: H + ky + kr,
        flat: false,
        print: () => [
          { geo: up(body()), color: "base", name: "Corps" },
          ...relief().map((g) => ({ geo: up(g), color: "letters" as const, name: "Corps" })),
          { geo: up(lid()).translate(r * 2 + 16, 0, 6), color: "base", name: "Couvercle" },
        ],
      };
    }
  }
  throw new Error(`Gabarit inconnu : ${i.model}`);
}

// Pièces prêtes à poser sur le plateau, z vers le haut.
export function printParts(built: Built): Part[] {
  if (built.print) return built.print();
  return built.flat ? built.parts : built.parts.map((p) => ({ ...p, geo: p.geo.clone().rotateX(Math.PI / 2) }));
}
