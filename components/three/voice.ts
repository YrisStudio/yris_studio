// Vase de voix : VOICE_N hauteurs lues de bas en haut donnent le rayon du vase. Une bande lisse en bas porte le texte.
import { decodeVoice } from "@/lib/voix";
import type { Face } from "./font";
import type { Built } from "./models";
import { word, wrap } from "./shapes";
import { Skin, smoothstep, type Row } from "./surface";

export const VASE = { band: 17, foot: 31, wall: 2.2, floor: 3 };
const RMIN = 28, RMAX = 47;

// Rayon à la hauteur s (0 à 1) du corps, courbe douce entre les mesures.
export function profile(levels: number[], height: number) {
  const n = levels.length, r = levels.map((v) => RMIN + (RMAX - RMIN) * v ** 0.9);
  // Pente limitée dans les deux sens : rien ne pend dans le vide à l'impression.
  const most = (height / n) * 1.15;
  r[0] = Math.min(Math.max(r[0], VASE.foot - 1), VASE.foot + 2);
  for (let i = 1; i < n; i++) r[i] = Math.min(r[i], r[i - 1] + most);
  for (let i = n - 2; i >= 0; i--) r[i] = Math.min(r[i], r[i + 1] + most);
  const at = (i: number) => r[Math.min(n - 1, Math.max(0, i))];
  return (s: number) => {
    const x = s * n - 0.5, i = Math.floor(x), f = x - i;
    // Lissage B-spline : garde les bosses, efface les cassures.
    const v = ((1 - f) ** 3 * at(i - 1) + (3 * f ** 3 - 6 * f * f + 4) * at(i) + (-3 * f ** 3 + 3 * f * f + 3 * f + 1) * at(i + 1) + f ** 3 * at(i + 2)) / 6;
    return v + 4 * smoothstep(0.9, 1, s) ** 2; // lèvre légèrement évasée
  };
}

export function voiceSkin(levels: number[], total: number, style: string) {
  const { band, foot, wall, floor } = VASE, height = total - band, rad = profile(levels, height);
  const low = style === "facettes", twisted = style === "torsade";
  const lobes = 11, nu = low ? 12 : twisted ? lobes * 14 : 96, m = low ? Math.round(height / 9) : 104;
  const skin = new Skin(nu);
  const inner: Row[] = [];
  const rows = Array.from({ length: m + 1 }, (_, j): Row => {
    const s = j / m, y = band + s * height, R = low && !j ? foot / Math.cos(Math.PI / nu) : rad(s) * smoothstep(-0.12, 0.06, s) + foot * (1 - smoothstep(-0.12, 0.06, s));
    const turn = low ? (j % 2) * (Math.PI / nu) : twisted ? s * 1.9 : 0;
    if (!twisted) return { y, r: R, turn };
    const r = new Float32Array(nu), depth = 0.115 * smoothstep(0, 0.12, s);
    for (let i = 0; i < nu; i++) r[i] = R * (1 + depth * (Math.abs(Math.cos((i / nu) * Math.PI * lobes)) ** 0.85 - 0.72));
    return { y, r, turn };
  });
  const thin = (r: Row["r"]) => (typeof r === "number" ? r - wall : r.map((v) => v - wall));
  for (const q of rows) inner.unshift({ ...q, r: thin(q.r) });
  const f = (y: number, r: Row["r"]): Row => ({ y, r }), ri = foot - wall;
  const first = rows[0], top = rows[m], rim = inner[0], last = inner[m];
  // Pied rond : dessous, petit arrondi, bande lisse, puis évasement à 45° jusqu'au départ du corps.
  const under = (s: Skin, r: Row["r"]) => {
    const wide = typeof r === "number" ? r : Math.max(...r), neck = band - Math.max(0.6, Math.abs(wide - foot));
    s.band([f(0, 0), f(0, foot - 0.8)]).band([f(0, foot - 0.8), f(0.25, foot - 0.25), f(0.8, foot), f(neck, foot)]).band([f(neck, foot), f(band, r)]);
  };
  const inside = (s: Skin, r: Row["r"]) => s.band([f(band, r), f(band, ri)]).band([f(band, ri), f(floor, ri)]).band([f(floor, ri), f(floor, 0)]);
  if (!low) {
    under(skin, first.r);
    skin.band(rows).band([top, rim]).band(inner);
    inside(skin, last.r);
    return [skin.geo()];
  }
  // Corps à facettes : 12 pans posés sur un pied rond, deux volumes fermés qui se touchent.
  skin.facets(rows, (_, j) => j % 2 === 1, true).band([top, rim]).facets(inner, (_, j) => (m - j) % 2 === 1, true).band([last, first]);
  const round = new Skin(96), pan = Math.PI / nu;
  const sides = (r: Row["r"]) => Float32Array.from({ length: 96 }, (_, i) => ((r as number) * Math.cos(pan)) / Math.cos((((i / 96) * Math.PI * 2) % (2 * pan)) - pan));
  under(round, sides(first.r));
  round.band([f(band, sides(first.r)), f(band, sides(last.r))]);
  inside(round, sides(last.r));
  return [round.geo(), skin.geo()];
}

export function buildVoice(face: Face, code: string, text: string, style: string, size: string): Built {
  const total = size === "l" ? 210 : 150, { foot, band } = VASE;
  const parts: Built["parts"] = voiceSkin(decodeVoice(code), total, style).map((geo) => ({ geo, color: "base", name: "Vase" }));
  if (text) parts.push({ geo: wrap(word(face, text, 9.5, 1.3, { maxW: 66, cy: band / 2 - 0.3, z: -0.4, bevel: 0.25 }).geo, foot), color: "letters", name: "Vase" });
  return { parts, w: Math.round(RMAX * 2.1), h: total, d: Math.round(RMAX * 2.1), flat: false };
}
