// Rendus photo de tous les articles, dans chacune de leurs couleurs (Blender doit être installé).
// Usage : node scripts/rendus/tout.mjs [slug…]   (sans slug : tous les articles de articles.json)
// Écrit les images dans public/rendus/photos/ et la liste dans lib/rendus-photos.json,
// que la fiche article lit pour changer les photos selon la couleur choisie.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const blender = process.env.BLENDER ?? "C:/Program Files/Blender Foundation/Blender 4.1/blender.exe";
const out = path.join(root, "public/rendus/photos");
const manifestPath = path.join(root, "lib/rendus-photos.json");
const articles = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "articles.json"), "utf8"));

// Mêmes teintes que lib/colors.ts (pastilles de couleur du site).
const swatches = [
  [/noir/i, "#161616"],
  [/blanc/i, "#f5f5f2"],
  [/gris/i, "#8a8a86"],
  [/argent/i, "#c0c0c0"],
  [/rouge/i, "#d62828"],
  [/orange/i, "#f77f00"],
  [/jaune/i, "#f4c430"],
  [/vert/i, "#22a04b"],
  [/bleu/i, "#2563eb"],
  [/violet|mauve/i, "#7c3aed"],
  [/rose/i, "#ec4899"],
  [/marron|bois|beige/i, "#8b5a2b"],
];
const hex = (name) => swatches.find(([re]) => re.test(name))?.[1] ?? "#8f8d88";
const key = (name) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-") || "standard";

const only = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};

for (const a of articles) {
  if (only.length && !only.includes(a.slug)) continue;
  const stl = path.join(root, "public/modeles", `${a.slug}.stl`);
  if (!fs.existsSync(stl)) {
    console.log("Pas de modèle pour", a.slug);
    continue;
  }
  const shots = a.slug === "support-casque" ? ["packshot", "casque", "bureau"] : ["packshot", "bureau"];
  manifest[a.slug] = {};
  for (const color of a.colors.length ? a.colors : [""]) {
    const k = color ? key(color) : "standard";
    console.log(`→ ${a.slug} · ${color || "couleur standard"}`);
    execFileSync(blender, ["-b", "-P", path.join(import.meta.dirname, "scene.py"), "--", stl, out, a.slug, hex(color), k, shots.join(",")], {
      stdio: ["ignore", "ignore", "inherit"],
    });
    manifest[a.slug][color] = shots.map((s) => `/rendus/photos/${a.slug}-${k}-${s}.webp`);
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
}
console.log("Terminé :", manifestPath);
