// Photophore secret : une peau blanche, une paroi intérieure colorée où le prénom est découpé.
// De jour on ne voit que le blanc ; allumé, la lumière traverse mieux là où la couleur manque.
import * as THREE from "three";
import { fitLine, lineShapes, paintLine, type Face } from "./font";
import type { Built } from "./models";
import { extrude, flake, heart, lathe, star, wrap } from "./shapes";

export const LANTERN = { r: 40, h: 100, skin: 1, inner: 1.2, floor: 2.4, flame: 26 };
const MID = LANTERN.r - LANTERN.skin; // limite entre les deux matières
const TAU = Math.PI * 2, NAME_Y = 50;

type Spot = { a: number; y: number; r: number; turn: number };

// Semis régulier de motifs, toujours le même : le prénom fait seulement de la place au milieu.
const spots: Spot[] = (() => {
  let seed = 20261;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const list: Spot[] = [];
  for (let n = 0; n < 5000 && list.length < 96; n++) {
    const r = n < 900 ? 5.4 : n < 2200 ? 3.7 : 2.3;
    const s = { a: (rnd() - 0.5) * TAU, y: 11 + rnd() * (LANTERN.h - 20), r, turn: (rnd() - 0.5) * 0.7 };
    if (s.y - r < 7 || s.y + r > LANTERN.h - 5 || Math.abs(s.a) > Math.PI - (r + 1.5) / MID) continue;
    if (list.every((q) => Math.hypot((q.a - s.a) * MID, q.y - s.y) > q.r + r + 3.1)) list.push(s);
  }
  return list;
})();

function layout(face: Face, text: string) {
  const line = text ? fitLine(face, text, 23, 74) : null;
  const w = line ? line.x1 - line.x0 : 0, h = line ? line.y1 - line.y0 : 0;
  const free = spots.filter((s) => !line || Math.abs(s.a * MID) > w / 2 + s.r + 3.5 || Math.abs(s.y - NAME_Y) > h / 2 + s.r + 3);
  return { line, free };
}

const motifShape = (kind: string, s: Spot, k: number) =>
  kind === "coeurs" ? heart(s.r * 1.9, 0, 0) : kind === "flocons" ? flake(s.r * 1.12 * k) : star(s.r * 1.08, 0, 0, 0.5, 0.18);

// Contour d'un motif sur la paroi déroulée, au rayon r.
function motifPoints(kind: string, s: Spot, r: number) {
  const c = Math.cos(kind === "coeurs" ? s.turn * 0.5 : s.turn), n = Math.sin(kind === "coeurs" ? s.turn * 0.5 : s.turn);
  return motifShape(kind, s, 1)
    .extractPoints(kind === "coeurs" ? 6 : 2)
    .shape.map((p) => new THREE.Vector2(s.a * r + p.x * c - p.y * n, s.y + p.x * n + p.y * c));
}

// Paroi déroulée, percée, puis enroulée. Les deux bouts se rejoignent exactement au dos.
function sheet(r: number, thick: number, holes: THREE.Path[], y0: number) {
  const W = Math.PI * r, step = W / 36, plate = new THREE.Shape();
  plate.moveTo(-W, y0);
  plate.lineTo(W, y0);
  plate.lineTo(W, LANTERN.h);
  plate.lineTo(-W, LANTERN.h);
  plate.closePath();
  plate.holes = holes;
  const flat = extrude(plate, thick, { sharp: true });
  // On retire les deux tranches du bout : elles se toucheraient à l'intérieur de la matière.
  const p = flat.getAttribute("position").array, n = flat.getAttribute("normal").array, P: number[] = [], N: number[] = [];
  for (let i = 0; i < p.length; i += 9) {
    if (Math.abs(Math.abs(p[i]) - W) < 1e-3 && Math.abs(p[i] - p[i + 3]) < 1e-3 && Math.abs(p[i] - p[i + 6]) < 1e-3) continue;
    for (let j = i; j < i + 9; j++) {
      P.push(p[j]);
      N.push(n[j]);
    }
  }
  flat.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  return wrap(g, r, step);
}

export function buildLantern(face: Face, text: string, kind: string): Built {
  const { line, free } = layout(face, text);
  const holes = (r: number) => free.map((s) => new THREE.Path(motifPoints(kind, s, r).reverse()));
  const rIn = MID - LANTERN.inner, y0 = LANTERN.floor;
  const parts: Built["parts"] = [{ geo: sheet(MID, LANTERN.skin, holes(MID), 0), color: "skin", name: "Photophore" }];

  const cut = holes(rIn), islands: THREE.Shape[] = [];
  for (const s of line ? lineShapes(face, line, 0, NAME_Y) : []) {
    const { shape, holes: counters } = s.extractPoints(6);
    cut.push(new THREE.Path(shape));
    // Le centre des lettres fermées (a, e, o…) reste en place dans la peau blanche.
    islands.push(...counters.map((c) => new THREE.Shape(c)));
  }
  parts.push({ geo: sheet(rIn, LANTERN.inner, cut, y0), color: "base", name: "Photophore" });
  if (islands.length) parts.push({ geo: wrap(extrude(islands, LANTERN.inner, { sharp: true }), rIn), color: "base", name: "Photophore" });
  parts.push({ geo: lathe([[0, 0], [MID, 0], [MID, y0], [0, y0]], 96), color: "skin", name: "Photophore" });
  return { parts, w: LANTERN.r * 2, h: LANTERN.h, d: LANTERN.r * 2, flat: false };
}

// Carte de la paroi pour la lumière : rouge = couleur présente, vert = trou. Un tour en largeur, la hauteur en hauteur.
export function lanternMap(face: Face, text: string, kind: string, size = 1024) {
  const canvas = document.createElement("canvas");
  const px = size / (TAU * MID);
  canvas.width = size;
  canvas.height = Math.round(LANTERN.h * px);
  const ctx = canvas.getContext("2d")!, { line, free } = layout(face, text);
  ctx.fillStyle = "#f00";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  if (line) paintLine(ctx, face, line, Math.PI * MID, NAME_Y, px);
  ctx.fillStyle = "#0f0";
  for (const s of free) {
    ctx.beginPath();
    motifPoints(kind, s, MID).forEach((p, i) => (i ? ctx.lineTo((p.x + Math.PI * MID) * px, p.y * px) : ctx.moveTo((p.x + Math.PI * MID) * px, p.y * px)));
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.flipY = false;
  map.wrapS = THREE.RepeatWrapping;
  // Pas de niveaux réduits : la couture au dos ferait apparaître un trait.
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  return map;
}

