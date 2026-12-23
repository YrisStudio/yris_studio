// Pot à crayons : un motif sculpté qui s'efface autour du prénom.
import type { Face } from "./font";
import type { Built } from "./models";
import { word, wrap } from "./shapes";
import { Skin, smoothstep, type Row } from "./surface";

export const POT = { r: 40.5, h: 100, wall: 2.4, floor: 3 };
const TAU = Math.PI * 2;
const saw = (v: number) => v - Math.floor(v);
const SCALES = 14; // écailles par tour

// Colonnes, pas vertical et relief de chaque motif. u : angle en tours, y : hauteur, t : torsion de 0 à 1.
type Motif = { nu: number; rows: number; at: (u: number, y: number, t: number) => number };
const MOTIFS: Record<string, Motif> = {
  // Cannelures bombées, séparées par un sillon net.
  torsade: { nu: 22 * 12, rows: 50, at: (u) => Math.abs(Math.cos(u * Math.PI * 22)) ** 0.9 },
  vagues: {
    nu: 200,
    rows: 100,
    at: (u, y, t) => 0.5 + 0.5 * Math.sin((y / 11.5) * TAU + (0.5 + 2.6 * t) * Math.sin(u * TAU * 4)),
  },
  // Pointes de diamant : losanges en quinconce.
  facettes: { nu: 14 * 8, rows: 56, at: (u, y) => Math.abs(1 - Math.abs(2 * saw(u * 14) - 1) - Math.abs(2 * saw((y / POT.h) * 7) - 1)) },
  // Écailles rondes tournées vers le haut : chaque rangée passe devant la suivante, aucune partie ne pend dans le vide.
  ecailles: {
    nu: SCALES * 24,
    rows: 132,
    at: (u, y) => {
      const W = (TAU * POT.r) / SCALES, H = W / 2, rho = H * 1.05;
      let v = 0;
      // Du fond vers l'avant : l'écaille la plus basse recouvre les autres.
      for (let k = Math.floor((y + rho) / H); k * H > y - rho - 1; k--) {
        const x = (saw(u * SCALES + (k & 1 ? 0.5 : 0)) - 0.5) * W, dy = y - k * H;
        const up = 0.08 + 0.42 * (dy / rho + 1) + 0.08 * (1 - (x / rho) ** 2);
        v += (up - v) * smoothstep(-0.55, 0.75, rho - Math.hypot(x, dy));
      }
      return v;
    },
  },
};

export function buildPot(face: Face, text: string, motif: string, torsion: number, relief: number): Built {
  const m = MOTIFS[motif] ?? MOTIFS.torsade;
  const { r: R, h: H, wall, floor } = POT, t = torsion / 100, amp = 0.9 + (relief / 100) * 3;
  const letters = word(face, text || " ", 23, 2.1, { maxW: 80, cy: H / 2, z: -0.5, bevel: 0.45 });
  const hw = letters.w / 2 + 4, hh = Math.max(letters.h / 2, 6) + 3.5;
  // Zone lisse sous le prénom : distance à un rectangle arrondi, en millimètres.
  const calm = (a: number, y: number) => {
    if (!text) return 1;
    const dx = Math.max(Math.abs(a) * R - hw + 6, 0), dy = Math.max(Math.abs(y - H / 2) - hh + 6, 0);
    return smoothstep(6, 19, Math.hypot(dx, dy));
  };
  const turn = (y: number) => (motif === "vagues" ? 0 : t * 1.9 * (y / H - 0.5));
  const E = 1.1; // arrondi des bords haut et bas
  const ys = [0, 0.12, 0.35, 0.7, ...Array.from({ length: m.rows - 1 }, (_, j) => ((j + 1) * H) / m.rows).filter((y) => y > 0.9 && y < H - 0.9), H - 0.7, H - 0.35, H - 0.12, H];
  const rows = ys.map((y): Row => {
    const off = Math.min(y, H - y), cut = off < E ? E - Math.sqrt(E * E - (E - off) ** 2) : 0, s = turn(y);
    const r = new Float32Array(m.nu);
    for (let i = 0; i < m.nu; i++) {
      let a = (i / m.nu) * TAU + s;
      a -= Math.round(a / TAU) * TAU;
      r[i] = R + amp * m.at(i / m.nu, y, t) * calm(a, y) - cut * 0.85;
    }
    return { y, r, turn: s };
  });
  const skin = new Skin(m.nu), ri = R - wall, s0 = turn(0), s1 = turn(H);
  skin.band([{ y: 0, r: 0, turn: s0 }, rows[0]]);
  if (motif === "facettes") skin.facets(rows, (i, j) => (saw((i + 0.5) / 8) < 0.5) === (saw(((ys[j] + ys[j + 1]) / 2 / H) * 7) < 0.5));
  else skin.band(rows);
  skin
    .band([rows[rows.length - 1], { y: H, r: ri + 0.5, turn: s1 }])
    .band([{ y: H, r: ri + 0.5, turn: s1 }, { y: H - 0.5, r: ri, turn: s1 }, { y: floor, r: ri, turn: s1 }])
    .band([{ y: floor, r: ri, turn: s1 }, { y: floor, r: 0, turn: s1 }]);
  const parts: Built["parts"] = [{ geo: skin.geo(), color: "base" }];
  if (text) parts.push({ geo: wrap(letters.geo, R), color: "letters" });
  const w = Math.round((R + amp) * 2);
  return { parts, w, h: H, d: w, flat: false };
}
