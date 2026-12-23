// Lettres des objets personnalisés : contours de public/fonts/yris-rond.typeface.json
// (fabriqué par scripts/police/typeface.py), mis en ligne avec le crénage de la police.
import * as THREE from "three";

export type Face = {
  glyphs: Record<string, { ha: number; o: string }>;
  resolution: number;
  capHeight: number;
  xHeight: number;
  kern: Record<string, Record<string, number>>;
};

let face: Promise<Face> | null = null;
export function loadFace(): Promise<Face> {
  face ??= fetch("/fonts/yris-rond.typeface.json").then((r) => {
    if (!r.ok) {
      face = null;
      throw new Error(`Police 3D : HTTP ${r.status}`);
    }
    return r.json();
  });
  return face;
}

// Un tracé : point de départ, puis des segments [x, y] (droite) ou [x, y, cx, cy] (courbe).
export type Contour = { x: number; y: number; segs: number[][] };

const parsed = new WeakMap<Face, Map<string, Contour[]>>();
export function contours(face: Face, ch: string): Contour[] {
  let cache = parsed.get(face);
  if (!cache) parsed.set(face, (cache = new Map()));
  let list = cache.get(ch);
  if (!list) {
    list = [];
    const t = (face.glyphs[ch]?.o ?? "").trim().split(" ");
    for (let i = 0; i < t.length; ) {
      const op = t[i++];
      const n = op === "q" ? 4 : 2;
      const v = t.slice(i, i + n).map(Number);
      i += n;
      if (op === "m") list.push({ x: v[0], y: v[1], segs: [] });
      else if (op === "l" || op === "q") list[list.length - 1].segs.push(v);
    }
    cache.set(ch, list);
  }
  return list;
}

// Aire signée (points et contrôles) : négative pour un contour plein, positive pour un trou.
function area(c: Contour) {
  let a = 0, x = c.x, y = c.y;
  for (const s of c.segs) {
    for (const [nx, ny] of s.length === 4 ? [[s[2], s[3]], [s[0], s[1]]] : [[s[0], s[1]]]) {
      a += x * ny - nx * y;
      x = nx;
      y = ny;
    }
  }
  return a / 2;
}

// Accents plus larges que leur lettre : côte à côte (« îï »), ils se chevaucheraient.
const WIDE = /[ÌÍÎÏìíîï]/;
const reach = (face: Face, ch: string) => {
  const xs = contours(face, ch).flatMap((c) => [c.x, ...c.segs.map((s) => s[0])]);
  return [Math.min(...xs), Math.max(...xs)];
};

export type Placed = { ch: string; x: number }; // position du signe sur la ligne, en millimètres
export type Line = { items: Placed[]; k: number; x0: number; x1: number; y0: number; y1: number };

// Met une ligne en place. `size` = taille de la police en mm ; `track` = espace ajouté entre les signes, en mm.
export function setLine(face: Face, text: string, size: number, track = 0): Line {
  const k = size / face.resolution;
  const items: Placed[] = [];
  let x = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, prev = "";
  for (const raw of text) {
    const ch = face.glyphs[raw] ? raw : raw === "Ÿ" ? "Y" : " ";
    x += (face.kern[prev]?.[ch] ?? 0) * k + (prev ? track : 0);
    if (WIDE.test(prev) && WIDE.test(ch)) x += Math.max(0, reach(face, prev)[1] - face.glyphs[prev].ha - reach(face, ch)[0] + 90) * k;
    items.push({ ch, x });
    for (const c of contours(face, ch)) {
      const see = (px: number, py: number) => {
        x0 = Math.min(x0, x + px * k);
        x1 = Math.max(x1, x + px * k);
        y0 = Math.min(y0, py * k);
        y1 = Math.max(y1, py * k);
      };
      see(c.x, c.y);
      for (const s of c.segs) see(s[0], s[1]);
    }
    x += face.glyphs[ch].ha * k;
    prev = ch;
  }
  return x0 === Infinity ? { items, k, x0: 0, x1: 0, y0: 0, y1: 0 } : { items, k, x0, x1, y0, y1 };
}

// Trace un contour dans un Shape/Path three.js.
function draw<T extends THREE.Path>(p: T, c: Contour, k: number, dx: number, dy: number) {
  p.moveTo(dx + c.x * k, dy + c.y * k);
  for (const s of c.segs) {
    if (s.length === 4) p.quadraticCurveTo(dx + s[2] * k, dy + s[3] * k, dx + s[0] * k, dy + s[1] * k);
    else p.lineTo(dx + s[0] * k, dy + s[1] * k);
  }
  p.closePath();
  return p;
}

const inside = (px: number, py: number, c: Contour) => {
  let hit = false, x = c.x, y = c.y;
  for (const s of c.segs) {
    if (s[1] > py !== y > py && px < ((x - s[0]) * (py - s[1])) / (y - s[1]) + s[0]) hit = !hit;
    x = s[0];
    y = s[1];
  }
  return hit;
};

// Formes d'une ligne, centrée en (cx, cy).
export function lineShapes(face: Face, line: Line, cx = 0, cy = 0) {
  const dx = cx - (line.x0 + line.x1) / 2, dy = cy - (line.y0 + line.y1) / 2;
  const shapes: THREE.Shape[] = [];
  for (const it of line.items) {
    const cs = contours(face, it.ch);
    const outer = cs.filter((c) => area(c) < 0).map((c) => ({ c, shape: draw(new THREE.Shape(), c, line.k, dx + it.x, dy) }));
    for (const h of cs.filter((c) => area(c) >= 0)) {
      const home = outer.filter((o) => inside(h.x, h.y, o.c)).sort((a, b) => area(b.c) - area(a.c))[0];
      home?.shape.holes.push(draw(new THREE.Path(), h, line.k, dx + it.x, dy));
    }
    shapes.push(...outer.map((o) => o.shape));
  }
  return shapes;
}

// Taille réduite si la ligne dépasse maxW : un prénom long rétrécit au lieu de déborder.
export function fitLine(face: Face, text: string, size: number, maxW = Infinity, track = 0) {
  const line = setLine(face, text, size, track);
  const w = line.x1 - line.x0;
  return w > maxW ? setLine(face, text, (size * maxW) / w, (track * maxW) / w) : line;
}

// Contours aplatis en points, avec un écart maximal `tol` (mm) à la vraie courbe.
export function flatten(c: Contour, k: number, dx: number, dy: number, tol = 0.05, sx = 1) {
  const pts: [number, number][] = [];
  const add = (x: number, y: number) => {
    const last = pts[pts.length - 1];
    if (!last || Math.abs(last[0] - x) + Math.abs(last[1] - y) > 1e-6) pts.push([x, y]);
  };
  let x = c.x, y = c.y;
  add(dx + x * k * sx, dy + y * k);
  for (const s of c.segs) {
    if (s.length === 4) {
      const [ex, ey, qx, qy] = s;
      const n = Math.max(1, Math.ceil(Math.sqrt((Math.hypot(x - 2 * qx + ex, y - 2 * qy + ey) * k) / (4 * tol))));
      for (let i = 1; i <= n; i++) {
        const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t;
        add(dx + (a * x + b * qx + d * ex) * k * sx, dy + (a * y + b * qy + d * ey) * k);
      }
    } else add(dx + s[0] * k * sx, dy + s[1] * k);
    x = s[0];
    y = s[1];
  }
  const [f, l] = [pts[0], pts[pts.length - 1]];
  if (pts.length > 1 && Math.abs(f[0] - l[0]) + Math.abs(f[1] - l[1]) < 1e-6) pts.pop();
  return pts;
}

// Même tracé pour un canvas 2D (motif du photophore).
export function paintLine(ctx: CanvasRenderingContext2D, face: Face, line: Line, cx: number, cy: number, px: number) {
  const dx = cx - (line.x0 + line.x1) / 2, dy = cy - (line.y0 + line.y1) / 2;
  ctx.beginPath();
  for (const it of line.items) {
    for (const c of contours(face, it.ch)) {
      const X = (v: number) => (dx + it.x + v * line.k) * px, Y = (v: number) => (dy + v * line.k) * px;
      ctx.moveTo(X(c.x), Y(c.y));
      for (const s of c.segs) {
        if (s.length === 4) ctx.quadraticCurveTo(X(s[2]), Y(s[3]), X(s[0]), Y(s[1]));
        else ctx.lineTo(X(s[0]), Y(s[1]));
      }
      ctx.closePath();
    }
  }
  ctx.fill("nonzero");
}
