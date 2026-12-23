// Fichier d'impression 3MF : les volumes exacts de l'aperçu, en millimètres, posés sur le plateau (z vers le haut).
// Une pièce par couleur, qui porte le nom de sa couleur : dans Bambu Studio, il reste à choisir la bobine de chacune.
import { strToU8, zipSync } from "three/addons/libs/fflate.module.js";
import { colorHex, persoMainText, type PersoProduct, type PersoValues } from "@/lib/perso";
import type { Face } from "./font";
import { modelInput } from "./input";
import { buildModel, printParts, type Part } from "./models";

const xml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Sommets partagés et triangles. Les points confondus (au dix-millième de mm) n'en font qu'un, volume par volume :
// deux volumes qui se touchent restent séparés.
function mesh(parts: Part[], low: number) {
  const V: string[] = [], T = new Set<string>();
  let next = 0;
  for (const { geo } of parts) {
    const p = geo.getAttribute("position").array, index = geo.index?.array, n = index ? index.length : p.length / 3;
    const seen = new Map<string, number>();
    const vertex = (i: number) => {
      const o = (index ? index[i] : i) * 3;
      const key = [p[o], p[o + 1], p[o + 2] - low].map((v) => String(Math.round(v * 1e4) / 1e4 || 0)).join(" ");
      let id = seen.get(key);
      if (id === undefined) {
        seen.set(key, (id = next++));
        const [x, y, z] = key.split(" ");
        V.push(`<vertex x="${x}" y="${y}" z="${z}"/>`);
      }
      return id;
    };
    for (let i = 0; i < n; i += 3) {
      let [a, b, c] = [vertex(i), vertex(i + 1), vertex(i + 2)];
      if (a === b || b === c || a === c) continue;
      while (a > b || a > c) [a, b, c] = [b, c, a];
      // Repli d'épaisseur nulle (deux faces opposées sur les mêmes points) : les deux s'annulent.
      if (!T.delete(`${a} ${c} ${b}`)) T.add(`${a} ${b} ${c}`);
    }
  }
  return `<mesh><vertices>${V.join("")}</vertices><triangles>${[...T].map((t) => { const [a, b, c] = t.split(" "); return `<triangle v1="${a}" v2="${b}" v3="${c}"/>`; }).join("")}</triangles></mesh>`;
}

export function print3mf(product: PersoProduct, values: PersoValues, face: Face) {
  const parts = printParts(buildModel(face, modelInput(product, values, false)));
  const { base, letters } = product.preview;
  const filament = { base: values[base], letters: values[letters], skin: "Blanc" };
  let low = Infinity;
  for (const { geo } of parts) {
    geo.computeBoundingBox();
    low = Math.min(low, geo.boundingBox!.min.z);
  }

  const names = [...new Set(parts.map((p) => filament[p.color]))];
  const objects: string[] = [], items: string[] = [];
  let id = 1;
  for (const piece of new Set(parts.map((p) => p.name ?? product.short))) {
    const mine = parts.filter((p) => (p.name ?? product.short) === piece), ids: number[] = [];
    for (const color of ["skin", "base", "letters"] as const) {
      const group = mine.filter((p) => p.color === color);
      if (!group.length) continue;
      ids.push(++id);
      objects.push(`<object id="${id}" type="model" name="${xml(`${piece}, ${filament[color].toLowerCase()}`)}" pid="1" pindex="${names.indexOf(filament[color])}">${mesh(group, low)}</object>`);
    }
    // Les couleurs d'une même pièce sont réunies : elles se déplacent ensemble sur le plateau.
    objects.push(`<object id="${++id}" type="model" name="${xml(piece)}"><components>${ids.map((i) => `<component objectid="${i}"/>`).join("")}</components></object>`);
    // Au centre du plateau. Plus longue que lui, la pièce est posée en diagonale.
    const x = mine.flatMap(({ geo }) => [geo.boundingBox!.min.x, geo.boundingBox!.max.x]);
    const k = Math.max(...x) - Math.min(...x) > 290 ? Math.SQRT1_2.toFixed(6) : "";
    items.push(`<item objectid="${id}" transform="${k ? `${k} ${k} 0 -${k} ${k} 0` : "1 0 0 0 1 0"} 0 0 1 150 150 0"/>`);
  }

  const text = persoMainText(product, values);
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="fr-FR" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${xml(`${product.name} ${text}`.trim())}</metadata><metadata name="Application">Yris Studio</metadata><resources><basematerials id="1">${names
    .map((n) => `<base name="${xml(n)}" displaycolor="${colorHex(n).toUpperCase()}"/>`)
    .join("")}</basematerials>${objects.join("")}</resources><build>${items.join("")}</build></model>`;

  const slug = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return {
    name: `${[product.id, slug].filter(Boolean).join("-")}.3mf`,
    data: zipSync({
      "[Content_Types].xml": strToU8(
        `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`,
      ),
      "_rels/.rels": strToU8(
        `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`,
      ),
      "3D/3dmodel.model": strToU8(model),
    }),
  };
}
