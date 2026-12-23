// Prénoms croisés : chaque bloc est l'intersection exacte de deux lettres, l'une vue de la gauche, l'autre de la droite.
// Calcul par tranches de hauteur : entre deux sommets de contour, une lettre se résume à des intervalles.
// Un bloc = (intervalles de la lettre A) × (intervalles de la lettre B). Pas d'approximation, volume fermé.
import * as THREE from "three";
import { contours, flatten, setLine, type Face, type Line } from "./font";
import type { Built, Part } from "./models";
import { extrude, heart, rounded, slice, word } from "./shapes";

type Pt = [number, number];
type Edge = { x0: number; y0: number; x1: number; y1: number; n0: Pt; n1: Pt }; // montante : y0 < y1, normales vers l'extérieur
type Poly = { edges: Edge[]; ys: number[]; x0: number; x1: number };

const SQ = Math.SQRT1_2;
const snap = (v: number) => Math.round(v * 1000) / 1000;

// Prépare une lettre : arêtes triées, normales lissées sur les courbes.
function poly(loops: Pt[][]): Poly {
  const edges: Edge[] = [], ys = new Set<number>();
  let x0 = Infinity, x1 = -Infinity;
  for (const raw of loops) {
    const pts = raw.map(([x, y]): Pt => [snap(x), snap(y)]).filter((p, i, a) => { const q = a[(i + 1) % a.length]; return p[0] !== q[0] || p[1] !== q[1]; });
    const n = pts.length;
    if (n < 3) continue;
    const dir = pts.map((p, i): Pt => { const q = pts[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; });
    // Normale au sommet i : moyenne des deux arêtes si l'angle est doux, sinon celle de l'arête.
    const at = (i: number, edge: number): Pt => {
      const a = dir[(i - 1 + n) % n], b = dir[i], own = dir[edge];
      if (a[0] * b[0] + a[1] * b[1] < 0.72) return [own[1], -own[0]];
      const tx = a[0] + b[0], ty = a[1] + b[1], l = Math.hypot(tx, ty);
      return [ty / l, -tx / l];
    };
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      ys.add(p[1]);
      x0 = Math.min(x0, p[0]);
      x1 = Math.max(x1, p[0]);
      if (p[1] === q[1]) continue;
      const a = at(i, i), b = at((i + 1) % n, i);
      edges.push(p[1] < q[1] ? { x0: p[0], y0: p[1], x1: q[0], y1: q[1], n0: a, n1: b } : { x0: q[0], y0: q[1], x1: p[0], y1: p[1], n0: b, n1: a });
    }
  }
  return { edges, ys: [...ys], x0, x1 };
}

type Side = { a: number; b: number; na: Pt; nb: Pt }; // abscisses et normales en bas et en haut de la tranche
// Intervalles [gauche, droite] d'une lettre entre les hauteurs ya et yb (aucun sommet entre les deux).
function section(p: Poly, ya: number, yb: number) {
  const mid = (ya + yb) / 2;
  const sides = p.edges
    .filter((e) => e.y0 < mid && e.y1 > mid)
    .map((e): Side => {
      const t0 = (ya - e.y0) / (e.y1 - e.y0), t1 = (yb - e.y0) / (e.y1 - e.y0);
      const mix = (t: number): Pt => [e.n0[0] + (e.n1[0] - e.n0[0]) * t, e.n0[1] + (e.n1[1] - e.n0[1]) * t];
      return { a: e.x0 + (e.x1 - e.x0) * t0, b: e.x0 + (e.x1 - e.x0) * t1, na: mix(t0), nb: mix(t1) };
    })
    .sort((l, r) => l.a + l.b - r.a - r.b);
  const out: [Side, Side][] = [];
  for (let i = 0; i + 1 < sides.length; i += 2) out.push([sides[i], sides[i + 1]]);
  // Normales tournées vers l'extérieur : gauche vers −, droite vers +.
  for (const [l, r] of out) {
    if (l.na[0] + l.nb[0] > 0) { l.na = [-l.na[0], -l.na[1]]; l.nb = [-l.nb[0], -l.nb[1]]; }
    if (r.na[0] + r.nb[0] < 0) { r.na = [-r.na[0], -r.na[1]]; r.nb = [-r.nb[0], -r.nb[1]]; }
  }
  return out;
}

const uniq = (v: number[]) => [...v].sort((a, b) => a - b).filter((x, i, s) => !i || x - s[i - 1] > 1e-7);

// Volume commun aux deux lettres. u suit la lettre A, v la lettre B.
function cross(A: Poly, B: Poly, bottom: number) {
  const P: number[] = [], N: number[] = [];
  const put = (u: number, y: number, v: number, nu: number, ny: number, nv: number) => {
    P.push(SQ * (u + v), y, SQ * (u - v));
    const l = Math.hypot(nu, ny, nv) || 1;
    N.push((SQ * (nu + nv)) / l, ny / l, (SQ * (nu - nv)) / l);
  };
  const ys = uniq([...A.ys, ...B.ys, bottom]).filter((y) => y >= bottom - 1e-9);
  const slabs = ys.slice(0, -1).map((ya, i) => ({ ya, yb: ys[i + 1], U: section(A, ya, ys[i + 1]), V: section(B, ya, ys[i + 1]) }));
  // Coupures présentes à chaque hauteur, des deux côtés : les faces voisines partagent les mêmes sommets.
  const cuts = ys.map((_, i) => {
    const lo = slabs[i - 1], hi = slabs[i];
    const take = (k: "U" | "V") => uniq([...(lo?.[k] ?? []).flatMap(([l, r]) => [l.b, r.b]), ...(hi?.[k] ?? []).flatMap(([l, r]) => [l.a, r.a])]);
    return { u: take("U"), v: take("V") };
  });

  slabs.forEach((s, i) => {
    if (!s.U.length || !s.V.length) return;
    // Paroi de la lettre `own`, prolongée sur toute la largeur [l, r] de l'autre lettre.
    const wall = (own: Side, l: Side, r: Side, isU: boolean, right: boolean) => {
      const along = isU ? "v" : "u";
      const row = (top: boolean) => {
        const x = top ? "b" : "a", from = l[x], to = r[x];
        return [from, ...cuts[i + (top ? 1 : 0)][along].filter((c) => c > from + 1e-7 && c < to - 1e-7), ...(to - from > 1e-7 ? [to] : [])];
      };
      const lo = row(false), hi = row(true);
      const point = (t: number, top: boolean) => {
        const w = top ? own.b : own.a, n = top ? own.nb : own.na, y = top ? s.yb : s.ya;
        if (isU) put(w, y, t, n[0], n[1], 0);
        else put(t, y, w, 0, n[1], n[0]);
      };
      // Le repère (u, y, v) est inversé par la rotation : l'ordre des sommets en tient compte.
      const flip = isU !== right;
      const tri = (a: [number, boolean], b: [number, boolean], c: [number, boolean]) => {
        for (const [t, top] of flip ? [a, c, b] : [a, b, c]) point(t, top);
      };
      let p = 0, q = 0;
      while (p < lo.length - 1 || q < hi.length - 1) {
        if (q >= hi.length - 1 || (p < lo.length - 1 && lo[p + 1] <= hi[q + 1])) {
          tri([lo[p], false], [lo[p + 1], false], [hi[q], true]);
          p++;
        } else {
          tri([lo[p], false], [hi[q + 1], true], [hi[q], true]);
          q++;
        }
      }
    };
    for (const [ul, ur] of s.U) {
      for (const [vl, vr] of s.V) {
        wall(ul, vl, vr, true, false);
        wall(ur, vl, vr, true, true);
        wall(vl, ul, ur, false, false);
        wall(vr, ul, ur, false, true);
      }
    }
  });

  // Faces horizontales : là où la matière commence ou s'arrête.
  ys.forEach((y, i) => {
    const lo = slabs[i - 1], hi = slabs[i], { u, v } = cuts[i];
    const has = (s: (typeof slabs)[number] | undefined, k: "a" | "b", cu: number, cv: number) =>
      !!s && s.U.some(([l, r]) => l[k] < cu && cu < r[k]) && s.V.some(([l, r]) => l[k] < cv && cv < r[k]);
    for (let a = 0; a + 1 < u.length; a++) {
      for (let b = 0; b + 1 < v.length; b++) {
        const cu = (u[a] + u[a + 1]) / 2, cv = (v[b] + v[b + 1]) / 2;
        const below = has(lo, "b", cu, cv), above = has(hi, "a", cu, cv);
        if (below === above) continue;
        const n = below ? 1 : -1;
        const q: Pt[] = [[u[a], v[b]], [u[a + 1], v[b]], [u[a + 1], v[b + 1]], [u[a], v[b + 1]]];
        for (const k of below ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) put(q[k][0], y, q[k][1], 0, n, 0);
      }
    }
  });
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
}

// Capitales sans accents ni ponctuation : il faut de la matière à toutes les hauteurs, dans les deux prénoms.
export const crossText = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "SS").replace(/[œŒ]/g, "OE").replace(/[æÆ]/g, "AE").replace(/[øØ]/g, "O").toUpperCase().replace(/[^A-Z0-9&]/g, "");

const HEART = "♥";
// Le prénom le plus court est complété par des cœurs, répartis de chaque côté.
function pad(a: string, n: number) {
  const k = n - a.length;
  return HEART.repeat(Math.floor(k / 2)) + a + HEART.repeat(Math.ceil(k / 2));
}

export const CROSS_BASE = 8;
const PLATE = 290; // côté utile du plateau d'impression, en mm

// Trop long pour le plateau, même en diagonale : l'objet sort en deux moitiés, réunies par une queue d'aronde cachée
// sous le socle. Repère : rangée le long de x, centrée, z vers le haut. `clear` : demi-largeur de la date, à ne pas couper.
function halves(blocks: THREE.BufferGeometry[], date: THREE.BufferGeometry | null, outline: THREE.Shape, d: number, clear: number): Part[] {
  const ends = blocks.map((g) => {
    g.computeBoundingBox();
    return [g.boundingBox!.min.x, g.boundingBox!.max.x];
  });
  const near = (a: number, b: number) => (Math.abs(b) < Math.abs(a) ? b : a);
  const cuts = ends.slice(1).map(([x], i) => (x + ends[i][1]) / 2), free = cuts.filter((c) => Math.abs(c) > clear);
  const at = (free.length ? free : cuts).reduce(near);
  // Contour de la queue d'aronde, `grow` mm plus large pour son logement.
  const w = Math.min(8, d * 0.18), tip = at + 11;
  const tail = (grow: number): Pt[] => [[at, -w - grow], [tip + grow, -w * 1.45 - grow], [tip + grow, w * 1.45 + grow], [at, w + grow]];
  const slab = (pts: Pt[], h: number) => extrude(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), h, { sharp: true });
  const base = extrude(outline, CROSS_BASE, { bevel: 1, curve: 12, sharp: true });
  const edge = outline.extractPoints(12).shape.filter((p) => p.x > at).map((p): Pt => [p.x, p.y]);

  const left = [slice(base, 0, at, -1), slab([[at - 4, -w], ...tail(0), [at - 4, w]], 3.9)];
  // À droite : une plaque évidée dessous, et le dessus d'un seul tenant. Elles se recouvrent de 0,2 mm.
  const right = [slab([[at, -d / 2], ...edge, [at, d / 2], ...tail(0.15).reverse()], 4.4), slice(slice(base, 0, at, 1), 2, 4.2, 1)];
  const parts: Part[] = [];
  const put = (side: -1 | 1, name: string, base: THREE.BufferGeometry[], tops: THREE.BufferGeometry[]) => {
    const mid = (at + side * Math.max(...edge.map((p) => p[0]))) / 2;
    const add = (color: Part["color"]) => (geo: THREE.BufferGeometry) => parts.push({ geo: geo.translate(-mid, (-side * (d + 10)) / 2, 0), color, name });
    base.forEach(add("base"));
    tops.forEach(add("letters"));
  };
  const mine = (side: number) => [...blocks.filter((_, i) => (ends[i][0] + ends[i][1] - 2 * at) * side > 0), ...(date && -at * side > 0 ? [date] : [])];
  put(-1, "Moitié gauche", left, mine(-1));
  put(1, "Moitié droite", right, mine(1));
  return parts;
}

export function buildCrossed(face: Face, textA: string, textB: string, date: string, size: string): Built {
  const cap = size === "l" ? 32 : 22, em = (cap * face.resolution) / face.capHeight, sx = 0.9;
  // Sans deuxième prénom, l'autre côté n'a que des cœurs.
  let a = crossText(textA), b = crossText(textB);
  const n = Math.max(a.length, b.length, 1);
  a = pad(a, n);
  b = pad(b, n);

  // Largeur de chaque signe, cœurs compris, avec le crénage : une ligne par prénom.
  const gap = cap * 0.085, heartW = cap * 1.04;
  const place = (s: string, track: number) => {
    const xs: { poly: Poly; c: number }[] = [];
    let x = 0;
    [...s].forEach((ch, i) => {
      let loops: Pt[][], w: number;
      if (ch === HEART) {
        loops = [heart(heartW, 0, cap - heartW * 0.41).extractPoints(9).shape.map((p): Pt => [p.x + heartW / 2, p.y])];
        w = heartW;
        if (i) x += gap * 0.6;
      } else {
        const line: Line = setLine(face, ch, em);
        const prev = s[i - 1];
        const kern = prev && prev !== HEART ? ((face.kern[prev]?.[ch] ?? 0) * em) / face.resolution : 0;
        x += kern * sx;
        loops = contours(face, ch).map((c) => flatten(c, line.k, -line.x0 * sx, 0, 0.035, sx));
        w = (line.x1 - line.x0) * sx;
      }
      xs.push({ poly: poly(loops.map((l) => l.map(([px, py]): Pt => [px + x, py]))), c: x + w / 2 });
      x += w + gap + track;
    });
    return { xs, w: x - gap - track };
  };
  let A = place(a, 0), B = place(b, 0);
  // Les deux lignes prennent la même longueur : la rangée reste droite sur le socle.
  if (n > 1) {
    const d = (A.w - B.w) / (n - 1), most = cap * 0.42;
    if (d > 0) B = place(b, Math.min(d, most));
    else A = place(a, Math.min(-d, most));
  }
  const sink = cap * 0.055; // les bas arrondis entrent dans le socle : bonne accroche
  const parts: Part[] = [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const ends: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const p = A.xs[i].poly, q = B.xs[i].poly;
    const geo = cross(p, q, 0);
    ends.push([SQ * (A.xs[i].c - A.w / 2 + B.xs[i].c - B.w / 2), SQ * (A.xs[i].c - A.w / 2 - B.xs[i].c + B.w / 2)]);
    geo.translate(-SQ * (A.w / 2 + B.w / 2), CROSS_BASE - sink, -SQ * (A.w / 2 - B.w / 2));
    parts.push({ geo, color: "letters" });
  }
  // Socle : un rectangle arrondi dans l'axe de la rangée, au plus près des blocs.
  const [f, l] = [ends[0], ends[n - 1]];
  const angle = n > 1 ? Math.atan2(l[1] - f[1], l[0] - f[0]) : 0, ca = Math.cos(angle), sa = Math.sin(angle);
  for (const { geo } of parts) {
    const p = geo.getAttribute("position").array;
    for (let i = 0; i < p.length; i += 3) {
      const X = p[i] * ca + p[i + 2] * sa, Z = p[i + 2] * ca - p[i] * sa;
      if (X < x0) x0 = X;
      if (X > x1) x1 = X;
      if (Z < z0) z0 = Z;
      if (Z > z1) z1 = Z;
    }
  }
  const m = 4, w = Math.max(x1 - x0 + m * 2, date ? 46 : 0), d = z1 - z0 + m * 2;
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const turn = (g: THREE.BufferGeometry) => g.translate(mx, 0, mz).rotateY(-angle);
  const outline = rounded(w, d, Math.min(9, d / 2 - 1));
  parts.push({ geo: turn(extrude(outline, CROSS_BASE, { bevel: 1, curve: 12 }).rotateX(-Math.PI / 2)), color: "base" });
  const note = date ? word(face, date, 6.6, 1.2, { maxW: w - 20, cy: CROSS_BASE / 2 - 0.3, bevel: 0.2 }) : null;
  if (note) parts.push({ geo: turn(note.geo.translate(0, 0, d / 2 - 0.4)), color: "letters" });
  return {
    parts,
    w: Math.round(w),
    h: Math.round(CROSS_BASE + cap),
    d: Math.round(d),
    flat: false,
    print: () => {
      const flat = parts.map((p) => ({ ...p, geo: p.geo.clone().rotateY(angle).translate(-mx, 0, -mz).rotateX(Math.PI / 2) }));
      if ((w + d) * Math.SQRT1_2 <= PLATE) return flat;
      return halves(flat.slice(0, n).map((p) => p.geo), note && flat[n + 1].geo, outline, d, note ? note.w / 2 + 3 : 0);
    },
  };
}
