// Formes 3D des objets personnalisables, en millimètres, comme la pièce imprimée.
// Ce fichier embarque three.js : il n'est chargé que par l'aperçu (import dynamique dans NamePreview).
import * as THREE from "three";
import { TessellateModifier } from "three/addons/modifiers/TessellateModifier.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import type { Font } from "three/addons/loaders/FontLoader.js";
import type { PersoModel } from "@/lib/perso";

export type ModelInput = { model: PersoModel; text: string; text2: string; note: string; shape: string; size: string };
type Part = { geo: THREE.BufferGeometry; color: "base" | "letters" };
// `upright` : objet posé debout, vu légèrement d'en haut. w × h : les cotes affichées au client.
export type Built = { parts: Part[]; w: number; h: number; upright: boolean };

/* ---------- Contours ---------- */

function rounded(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

const ellipse = (x: number, y: number, rx: number, ry: number, rot = 0) => {
  const s = new THREE.Shape();
  s.absellipse(x, y, rx, ry, 0, Math.PI * 2, false, rot);
  return s;
};

const hole = (x: number, y: number, r: number) => {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
};

// Cœur centré, largeur w.
function heart(w: number, cx = 0, cy = 0) {
  const k = w / 100;
  const P = (x: number, y: number): [number, number] => [cx + x * k, cy + y * k];
  const s = new THREE.Shape();
  s.moveTo(...P(0, 27));
  s.bezierCurveTo(...P(8, 45), ...P(50, 50), ...P(50, 14));
  s.bezierCurveTo(...P(50, -14), ...P(16, -30), ...P(0, -46));
  s.bezierCurveTo(...P(-16, -30), ...P(-50, -14), ...P(-50, 14));
  s.bezierCurveTo(...P(-50, 50), ...P(-8, 45), ...P(0, 27));
  return s;
}

function star(r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.56 : r;
    if (i) s.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else s.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  s.closePath();
  return s;
}

type Paw = "chien" | "chat";
// Patte : un grand coussinet et quatre doigts. Le chien a des griffes et des doigts allongés, le chat est tout rond.
// `grow` élargit chaque forme, pour la plaque de fond qui relie le tout.
function paw(kind: Paw, k = 1, cx = 0, cy = 0, grow = 0) {
  const g = 1 + grow / 21;
  const P = (x: number, y: number): [number, number] => [cx + x * k * g, cy + y * k * g];
  const main = new THREE.Shape();
  const shapes = [main];
  if (kind === "chien") {
    main.moveTo(...P(0, 17));
    main.bezierCurveTo(...P(12, 17), ...P(16, 4), ...P(23, -4));
    main.bezierCurveTo(...P(31, -14), ...P(20, -23), ...P(10, -19));
    main.bezierCurveTo(...P(4, -17), ...P(-4, -17), ...P(-10, -19));
    main.bezierCurveTo(...P(-20, -23), ...P(-31, -14), ...P(-23, -4));
    main.bezierCurveTo(...P(-16, 4), ...P(-12, 17), ...P(0, 17));
  } else {
    main.moveTo(...P(0, 12));
    main.bezierCurveTo(...P(14, 12), ...P(20, 4), ...P(23, -4));
    main.bezierCurveTo(...P(27, -15), ...P(18, -21), ...P(10, -16));
    main.bezierCurveTo(...P(6, -21), ...P(-6, -21), ...P(-10, -16));
    main.bezierCurveTo(...P(-18, -21), ...P(-27, -15), ...P(-23, -4));
    main.bezierCurveTo(...P(-20, 4), ...P(-14, 12), ...P(0, 12));
  }
  const toes = kind === "chien" ? [[11, 31, 7.4, 11.5, 0.08], [28, 14, 6.8, 10.8, 0.42]] : [[10, 25, 7.4, 8.8, 0.08], [26, 11, 6.8, 8.2, 0.4]];
  for (const [x, y, rx, ry, rot] of toes) {
    for (const side of [1, -1]) {
      // Fond du chien : doigts prolongés vers l'extérieur pour porter les griffes.
      const out = grow && kind === "chien" ? 2.6 : 0;
      const tx = cx + side * (x + Math.sin(rot) * out) * k, ty = cy + (y + Math.cos(rot) * out) * k;
      shapes.push(ellipse(tx, ty, (rx + grow) * k, (ry + grow + out) * k, -side * rot));
      if (kind === "chien" && !grow) {
        // Griffe : petite pointe détachée au bout du doigt.
        const a = Math.PI / 2 - side * rot;
        const at = (d: number, off: number): [number, number] => [
          cx + side * x * k + (Math.cos(a) * d - Math.sin(a) * off) * k,
          cy + y * k + (Math.sin(a) * d + Math.cos(a) * off) * k,
        ];
        const c = new THREE.Shape();
        c.moveTo(...at(ry + 1, 2.2));
        c.lineTo(...at(ry + 5.6, 0));
        c.lineTo(...at(ry + 1, -2.2));
        c.closePath();
        shapes.push(c);
      }
    }
  }
  if (grow) shapes.push(ellipse(cx, cy + 10 * k, 24 * k, 20 * k));
  return shapes;
}

/* ---------- Volumes ---------- */

const extrude = (shapes: THREE.Shape | THREE.Shape[], depth: number, z = 0) =>
  new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, z);

// Texte centré en (cx, cy). S'il est trop long, il rétrécit pour tenir dans maxW.
function word(font: Font, label: string, size: number, depth: number, maxW = Infinity, cx = 0, cy = 0, z = 0) {
  const make = (s: number) => {
    const g = new TextGeometry(label, { font, size: s, depth, curveSegments: 8 });
    g.computeBoundingBox();
    return g;
  };
  let geo = make(size);
  let bb = geo.boundingBox!;
  const width = bb.max.x - bb.min.x;
  if (width > maxW) {
    geo.dispose();
    geo = make((size * maxW) / width);
    bb = geo.boundingBox!;
  }
  const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y;
  geo.translate(cx - bb.min.x - w / 2, cy - bb.min.y - h / 2, z);
  return { geo, w, h };
}

// Enroule une géométrie plate autour d'un cylindre vertical de rayon r (texte sur l'urne).
function wrap(flat: THREE.BufferGeometry, r: number) {
  // Grandes facettes redécoupées, sinon elles coupent à travers le cylindre.
  const geo = new TessellateModifier(r / 12, 7).modify(flat);
  flat.dispose();
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / r, d = r + p.getZ(i);
    p.setXYZ(i, Math.sin(a) * d, p.getY(i), Math.cos(a) * d);
  }
  p.needsUpdate = true;
  return geo;
}

/* ---------- Objets ---------- */

// Diamètre et hauteur extérieurs du corps de l'urne (parois de 3 mm).
const URNS: Record<string, { r: number; h: number }> = { s: { r: 34, h: 80 }, m: { r: 46, h: 105 }, l: { r: 58, h: 125 } };

export function buildModel(font: Font, i: ModelInput): Built {
  const parts: Part[] = [];
  const base = (geo: THREE.BufferGeometry) => parts.push({ geo, color: "base" });
  const top = (geo: THREE.BufferGeometry) => parts.push({ geo, color: "letters" });

  switch (i.model) {
    case "porte-cles": {
      const ring = 11;
      const t = word(font, i.text, 14, 2.4, Infinity, ring / 2, 0, 3);
      const w = t.w + 12 + ring, h = t.h + 12;
      const plate = rounded(w, h, Math.min(6, h / 2));
      plate.holes.push(hole(-w / 2 + 6.5, 0, 2.6));
      base(extrude(plate, 3));
      top(t.geo);
      return { parts, w, h, upright: false };
    }

    case "plaque": {
      const t = word(font, i.text, 14, 5);
      const w = t.w + 10;
      base(extrude(rounded(w, 18, 4), 4).rotateX(-Math.PI / 2));
      top(t.geo.translate(0, 4 + t.h / 2, -2.5));
      return { parts, w, h: t.h + 4, upright: true };
    }

    // Patte en relief, prénom sur un bandeau dessous. Le porte-clés est la même pièce, réduite.
    case "patte": {
      const kind: Paw = i.shape === "chat" ? "chat" : "chien";
      const key = i.size === "porte-cles";
      const t = word(font, i.text, 13, 2.4, 110, 0, -36, 3);
      const barW = Math.max(t.w + 14, 58);
      const bar = rounded(barW, 22, 8, 0, -36);
      const topY = kind === "chien" ? 51 : 40;
      // Le bloc central relie solidement la patte au bandeau.
      base(extrude([...paw(kind, 1, 0, 0, 4.5), rounded(40, 18, 3, 0, -24), bar], 3));
      if (key) {
        const tab = ellipse(0, topY + 2, 8, 8);
        tab.holes.push(hole(0, topY + 4, 3.6));
        base(extrude([tab, rounded(11, 16, 3, 0, topY - 11)], 3));
      }
      top(extrude(paw(kind), 2, 3));
      top(t.geo);
      const k = key ? 0.55 : 1;
      if (key) parts.forEach((p) => p.geo.scale(k, k, 1));
      return { parts, w: Math.max(barW, 78) * k, h: (topY + 47 + (key ? 10 : 0)) * k, upright: false };
    }

    // Médaille de collier : prénom devant, numéro au dos.
    case "medaille": {
      let w: number, h: number;
      const tabbed = (y: number) => {
        const tab = ellipse(0, y, 5, 5);
        tab.holes.push(hole(0, y + 0.8, 2.3));
        base(extrude(tab, 3));
      };
      let t;
      if (i.shape === "os") {
        t = word(font, i.text, 8, 1.4, 44, 0, 0, 3);
        const half = Math.max(t.w, 16) / 2 + 3;
        base(extrude([rounded(half * 2, 15, 3), ...[1, -1].flatMap((sx) => [1, -1].map((sy) => ellipse(sx * half, sy * 5.6, 7, 7)))], 3));
        tabbed(10.5);
        w = half * 2 + 14;
        h = 28;
      } else if (i.shape === "coeur") {
        t = word(font, i.text, 8, 1.4, 30, 0, 3, 3);
        base(extrude(heart(42), 3));
        tabbed(15);
        w = 42;
        h = 40;
      } else {
        t = word(font, i.text, 8, 1.4, 28, 0, 0, 3);
        base(extrude(ellipse(0, 0, 18, 18), 3));
        tabbed(20.5);
        w = 36;
        h = 43;
      }
      top(t.geo);
      if (i.note) top(word(font, i.note, 4.6, 0.4, w * 0.72).geo.rotateY(Math.PI).translate(0, i.shape === "coeur" ? 3 : 0, 0));
      return { parts, w, h, upright: false };
    }

    // Plaque de porte : nuage, cœur ou étoile.
    case "porte": {
      let w: number, h: number;
      if (i.shape === "coeur") {
        base(extrude(heart(150), 4));
        top(word(font, i.text, 26, 2.4, 112, 0, 12, 4).geo);
        w = 150;
        h = 134;
      } else if (i.shape === "etoile") {
        const t = word(font, i.text, 24, 2.4, 130, 0, -4, 6);
        w = Math.max(150, t.w + 22);
        h = 143;
        base(extrude(star(79), 4));
        base(extrude(rounded(t.w + 22, 40, 12, 0, -4), 6));
        top(t.geo);
      } else {
        const t = word(font, i.text, 28, 2.4, 130, 0, -4, 4);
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
          ),
        );
        top(t.geo);
        w = half * 2 + 50;
        h = 87;
      }
      return { parts, w, h, upright: false };
    }

    // Cœur debout sur un socle, deux prénoms et une date.
    case "duo": {
      const cy = 52;
      base(extrude(heart(110, 0, cy), 6, -3));
      base(extrude(rounded(84, 30, 6), 6).rotateX(-Math.PI / 2));
      top(word(font, i.text, 12, 2, 74, 0, cy + 20, 3).geo);
      top(word(font, "&", 9, 2, 20, 0, cy + 3, 3).geo);
      top(word(font, i.text2, 12, 2, 60, 0, cy - 13, 3).geo);
      if (i.note) top(word(font, i.note, 5.5, 1.6, 30, 0, cy - 29, 3).geo);
      return { parts, w: 110, h: 102, upright: true };
    }

    // Urne pour animal : corps droit, couvercle, motif et texte en relief autour du cylindre.
    case "urne": {
      const { r, h: H } = URNS[i.size] ?? URNS.m;
      const v = (x: number, y: number) => new THREE.Vector2(x, y);
      const k = r / 46;
      // Tour de révolution, couture tournée vers l'arrière.
      const lathe = (pts: THREE.Vector2[]) => base(new THREE.LatheGeometry(pts, 96).rotateY(Math.PI));
      // Pied légèrement évasé, corps droit.
      lathe([v(0, 0), v(r + 2, 0), v(r + 3, 1), v(r + 3, 4 * k), v(r + 1.5, 6.5 * k), v(r, 9 * k), v(r, H), v(0, H)]);
      lathe([v(r - 3, H - 1), v(r - 3, H + 2)]); // joint d'ombre sous le couvercle
      // Couvercle bombé et petit bouton.
      const lid = [v(0, H + 1.6), v(r + 1.8, H + 1.6), v(r + 3, H + 2.8), v(r + 3, H + 6), v(r + 1.6, H + 7.4)];
      const dome = 17 * k;
      for (let a = 5; a <= 80; a += 5) {
        const q = THREE.MathUtils.degToRad(a);
        lid.push(v(Math.cos(q) * r, H + 7.4 + Math.sin(q) * dome));
      }
      const kr = 6.5 * k, ky = H + 7.4 + dome + kr * 0.75;
      for (let a = -50; a <= 90; a += 10) {
        const q = THREE.MathUtils.degToRad(a);
        lid.push(v(Math.max(Math.cos(q) * kr, 0), ky + Math.sin(q) * kr));
      }
      lathe(lid);
      const cy = H * 0.53;
      const motif = i.shape === "coeur" ? [heart(38 * k, 0, cy + 24 * k)] : paw(i.shape === "chat" ? "chat" : "chien", 0.58 * k, 0, cy + 20 * k);
      top(wrap(extrude(motif, 1.8, -0.6), r));
      top(wrap(word(font, i.text, 15 * k, 2.4, r * 1.4, 0, cy - 11 * k, -0.6).geo, r));
      if (i.note) top(wrap(word(font, i.note, 6.5 * k, 2, r * 1.3, 0, cy - 31 * k, -0.6).geo, r));
      return { parts, w: r * 2 + 6, h: ky + kr, upright: true };
    }
  }
}
