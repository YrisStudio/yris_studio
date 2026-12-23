// Outils de forme communs à tous les objets : contours, volumes à arêtes adoucies, texte enroulé.
// Toutes les cotes sont en millimètres, comme la pièce imprimée.
import * as THREE from "three";
import { fitLine, lineShapes, type Face } from "./font";

/* ---------- Contours ---------- */

export function rounded(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

export const ellipse = (x: number, y: number, rx: number, ry: number, rot = 0) => {
  const s = new THREE.Shape();
  s.absellipse(x, y, rx, ry, 0, Math.PI * 2, false, rot);
  return s;
};

export const hole = (x: number, y: number, r: number) => {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
};

// Cœur centré, largeur w.
export function heart(w: number, cx = 0, cy = 0) {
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

// Étoile à cinq branches, pointes arrondies (soft = 0 à 1).
export function star(r: number, cx = 0, cy = 0, inner = 0.56, soft = 0) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * inner : r;
    return new THREE.Vector2(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  });
  const s = new THREE.Shape();
  if (!soft) {
    s.setFromPoints(pts);
    s.closePath();
    return s;
  }
  pts.forEach((p, i) => {
    const a = pts[(i + 9) % 10], b = pts[(i + 1) % 10];
    const from = p.clone().lerp(a, soft * 0.5), to = p.clone().lerp(b, soft * 0.5);
    if (i) s.lineTo(from.x, from.y);
    else s.moveTo(from.x, from.y);
    s.quadraticCurveTo(p.x, p.y, to.x, to.y);
  });
  s.closePath();
  return s;
}

// Flocon : six branches et leurs barbes, en un seul contour.
export function flake(r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const half = [[0.2, 0.1], [0.42, 0.1], [0.6, 0.34], [0.72, 0.25], [0.62, 0.1], [1, 0.1]];
  const arm = [...half, ...half.map(([x, y]) => [x, -y]).reverse()].reverse();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 2, c = Math.cos(a), n = Math.sin(a);
    arm.forEach(([x, y], j) => {
      const X = cx + (x * c - y * n) * r, Y = cy + (x * n + y * c) * r;
      if (i || j) s.lineTo(X, Y);
      else s.moveTo(X, Y);
    });
  }
  s.closePath();
  return s;
}

export type Paw = "chien" | "chat";
// Patte : un grand coussinet et quatre doigts. Le chien a des griffes et des doigts allongés, le chat est tout rond.
// `grow` élargit chaque forme, pour la plaque de fond qui relie le tout.
export function paw(kind: Paw, k = 1, cx = 0, cy = 0, grow = 0) {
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

// Normales : les parois courbes sont lisses, les arêtes restent nettes et les faces planes bien plates.
// `cap(i)` dit si le triangle i appartient à un dessus ou un dessous plat.
export function smooth(geo: THREE.BufferGeometry, cap?: (tri: number) => boolean, crease = 0.6) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.getAttribute("position").array as ArrayLike<number>;
  const n = p.length / 9;
  const face = new Float32Array(n * 3);
  const near = new Map<number, number[]>();
  const M = 1 << 17, key = (i: number) => (Math.round(p[i] * 200) + M / 2) * M * M + (Math.round(p[i + 1] * 200) + M / 2) * M + Math.round(p[i + 2] * 200) + M / 2;
  const flat = new Uint8Array(n);
  for (let t = 0; t < n; t++) {
    const i = t * 9;
    const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2];
    const bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2];
    let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
    const l = Math.hypot(x, y, z) || 1;
    face[t * 3] = x /= l;
    face[t * 3 + 1] = y /= l;
    face[t * 3 + 2] = z /= l;
    if (cap?.(t)) {
      flat[t] = 1;
      continue;
    }
    for (let v = 0; v < 3; v++) {
      const k = key(i + v * 3), list = near.get(k);
      if (list) list.push(t);
      else near.set(k, [t]);
    }
  }
  const out = new Float32Array(n * 9), min = Math.cos(crease);
  for (let t = 0; t < n; t++) {
    const fx = face[t * 3], fy = face[t * 3 + 1], fz = face[t * 3 + 2];
    for (let v = 0; v < 3; v++) {
      const o = t * 9 + v * 3;
      let x = fx, y = fy, z = fz;
      if (!flat[t]) {
        x = y = z = 0;
        for (const q of near.get(key(o))!) {
          const qx = face[q * 3], qy = face[q * 3 + 1], qz = face[q * 3 + 2];
          if (qx * fx + qy * fy + qz * fz >= min) {
            x += qx;
            y += qy;
            z += qz;
          }
        }
        const l = Math.hypot(x, y, z) || 1;
        x /= l;
        y /= l;
        z /= l;
      }
      out[o] = x;
      out[o + 1] = y;
      out[o + 2] = z;
    }
  }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  g.deleteAttribute("uv");
  if (g !== geo) geo.dispose();
  return g;
}

// Contour sans points alignés ou confondus : la découpe des faces les saute alors que les parois les gardent,
// et le volume ne serait plus fermé. Écart toléré : 2 millièmes de mm.
function tidy(pts: THREE.Vector2[]) {
  const out = pts.slice();
  for (let i = 0; i < out.length && out.length > 3; ) {
    const a = out[(i || out.length) - 1], b = out[i], c = out[(i + 1) % out.length];
    const x = c.x - a.x, y = c.y - a.y, l = Math.hypot(x, y);
    if (l > 1e-6 && Math.abs((b.x - a.x) * y - (b.y - a.y) * x) / l > 2e-3) i++;
    else {
      out.splice(i, 1);
      if (i) i--;
    }
  }
  return out;
}

// Volume droit de z à z + depth, avec les arêtes du dessus (et du dessous si `both`) adoucies de `bevel` mm.
// Les faces sont découpées sur le contour d'origine, puis suivent son retrait : le volume est fermé même dans un angle très fin.
export function extrude(shapes: THREE.Shape | THREE.Shape[], depth: number, { z = 0, bevel = 0, both = false, curve = 20, sharp = false } = {}) {
  const b = Math.min(bevel, depth / 2), caps: number[] = [], sides: number[] = [];
  // Couches de bas en haut : [retrait du contour, hauteur].
  const arc = b ? [[0, b], [0.293 * b, 0.293 * b], [b, 0]] : [[0, 0]];
  const layers = [...(both && b ? [...arc].reverse() : [[0, 0]]), ...arc.map(([inset, down]) => [inset, depth - down])];

  for (const s of [shapes].flat()) {
    const { shape, holes } = s.extractPoints(curve);
    // Contour dans le sens direct, trous dans l'autre : la matière est toujours à gauche.
    const loops = [shape, ...holes].map((l, i) => {
      const t = tidy(l);
      return THREE.ShapeUtils.isClockWise(t) === !i ? t.reverse() : t;
    });
    // Direction de retrait de chaque sommet, limitée dans les pointes.
    const inward = loops.map((l) =>
      l.map((p, i) => {
        const a = l[(i || l.length) - 1], c = l[(i + 1) % l.length];
        const u = Math.hypot(p.x - a.x, p.y - a.y) || 1, v = Math.hypot(c.x - p.x, c.y - p.y) || 1;
        const x1 = (a.y - p.y) / u, y1 = (p.x - a.x) / u, x2 = (p.y - c.y) / v, y2 = (c.x - p.x) / v;
        const x = x1 + x2, y = y1 + y2, k = Math.min(1 / Math.max(1 + x1 * x2 + y1 * y2, 1e-6), Math.SQRT2 / (Math.hypot(x, y) || 1));
        return [x * k, y * k];
      }),
    );
    const at = (out: number[], q: number, i: number, layer: number) => {
      const p = loops[q][i], n = inward[q][i], [inset, h] = layers[layer];
      out.push(p.x + n[0] * inset, p.y + n[1] * inset, z + h);
    };
    // Une courbure infime évite les points alignés d'un trou à l'autre : la découpe garde ainsi tous les sommets.
    const bent = loops.map((l) => l.map((p) => new THREE.Vector2(p.x + 1e-7 * p.y * p.y, p.y + 1e-7 * p.x * p.x)));
    const flat = bent.flatMap((l, q) => l.map((p, i) => ({ p, q, i })));
    for (const face of THREE.ShapeUtils.triangulateShape(bent[0], bent.slice(1))) {
      const [f, g, h] = face.map((i) => flat[i]);
      const up = (g.p.x - f.p.x) * (h.p.y - f.p.y) - (g.p.y - f.p.y) * (h.p.x - f.p.x) > 0 ? [f, g, h] : [f, h, g];
      for (const v of up) at(caps, v.q, v.i, layers.length - 1);
      for (const v of up.reverse()) at(caps, v.q, v.i, 0);
    }
    loops.forEach((l, q) => {
      for (let i = 0; i < l.length; i++) {
        const j = (i + 1) % l.length;
        for (let k = 0; k + 1 < layers.length; k++) {
          for (const [p, up] of [[i, 0], [j, 0], [j, 1], [i, 0], [j, 1], [i, 1]]) at(sides, q, p, k + up);
        }
      }
    });
  }
  const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([...caps, ...sides], 3));
  if (!sharp) return smooth(geo, (t) => t < caps.length / 9);
  geo.computeVertexNormals(); // arêtes vives
  return geo;
}

// Texte centré en (cx, cy), posé sur la hauteur z. Trop long, il rétrécit pour tenir dans maxW.
export function word(
  face: Face, label: string, size: number, depth: number,
  { maxW = Infinity, cx = 0, cy = 0, z = 0, bevel = 0.35, both = false, track = 0 } = {},
) {
  const line = fitLine(face, label, size, maxW, track);
  // Petit texte : arêtes à peine adoucies, sinon les traits fins disparaîtraient.
  bevel = Math.min(bevel, line.k * face.resolution * 0.025);
  const geo = extrude(lineShapes(face, line, cx, cy), depth, { z, bevel, both, curve: 4 });
  return { geo, w: line.x1 - line.x0, h: line.y1 - line.y0 };
}

// Enroule une géométrie plate (face vers +z) autour d'un cylindre vertical de rayon r.
// Chaque triangle est d'abord découpé en bandes verticales : la courbure est exacte et les bords voisins se rejoignent.
export function wrap(flat: THREE.BufferGeometry, r: number, step = r / 12) {
  const p = flat.getAttribute("position").array, n = flat.getAttribute("normal").array;
  let P = new Float32Array(p.length * 3), N = new Float32Array(p.length * 3), size = 0;
  // Polygones de travail : 6 nombres par sommet (position, normale).
  let poly = new Float64Array(60), rest = new Float64Array(60), nPoly = 0, nRest = 0;
  const left = new Float64Array(60);
  let nLeft = 0;
  const copy = (from: Float64Array, i: number, to: Float64Array, j: number) => {
    for (let k = 0; k < 6; k++) to[j * 6 + k] = from[i * 6 + k];
  };
  const bend = (i: number) => {
    const o = i * 6, a = left[o] / r, d = r + left[o + 2], s = Math.sin(a), c = Math.cos(a);
    P[size] = s * d;
    P[size + 1] = left[o + 1];
    P[size + 2] = c * d;
    N[size] = left[o + 3] * c + left[o + 5] * s;
    N[size + 1] = left[o + 4];
    N[size + 2] = left[o + 5] * c - left[o + 3] * s;
    size += 3;
  };
  for (let i = 0; i < p.length; i += 9) {
    for (let v = 0; v < 3; v++) {
      for (let k = 0; k < 3; k++) {
        poly[v * 6 + k] = p[i + v * 3 + k];
        poly[v * 6 + 3 + k] = n[i + v * 3 + k];
      }
    }
    nPoly = 3;
    const lo = Math.min(poly[0], poly[6], poly[12]), hi = Math.max(poly[0], poly[6], poly[12]);
    for (let k = Math.floor(lo / step + 1e-6) + 1; nPoly >= 3; k++) {
      const x = k * step, last = x >= hi - 1e-6;
      nLeft = nRest = 0;
      for (let j = 0; j < nPoly; j++) {
        const vx = poly[j * 6];
        if (last || vx <= x) copy(poly, j, left, nLeft++);
        if (last) continue;
        if (vx >= x) copy(poly, j, rest, nRest++);
        const j2 = (j + 1) % nPoly, wx = poly[j2 * 6];
        if ((vx < x && wx > x) || (vx > x && wx < x)) {
          // Même calcul des deux côtés d'une arête partagée : toujours du plus petit x vers le plus grand.
          const A = (vx < wx ? j : j2) * 6, B = (vx < wx ? j2 : j) * 6, t = (x - poly[A]) / (poly[B] - poly[A]);
          left[nLeft * 6] = x;
          for (let q = 1; q < 6; q++) left[nLeft * 6 + q] = poly[A + q] + (poly[B + q] - poly[A + q]) * t;
          copy(left, nLeft++, rest, nRest++);
        }
      }
      if (size + nLeft * 9 > P.length) {
        const P2 = new Float32Array(P.length * 2), N2 = new Float32Array(P.length * 2);
        P2.set(P);
        N2.set(N);
        [P, N] = [P2, N2];
      }
      for (let j = 1; j + 1 < nLeft; j++) {
        bend(0);
        bend(j);
        bend(j + 1);
      }
      if (last) break;
      [poly, rest] = [rest, poly];
      nPoly = nRest;
    }
  }
  flat.dispose();
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.BufferAttribute(P.slice(0, size), 3))
    .setAttribute("normal", new THREE.BufferAttribute(N.slice(0, size), 3));
}

// Tour de révolution fermé autour de l'axe y, à partir d'un profil [rayon, hauteur] (de l'axe à l'axe).
export function lathe(profile: [number, number][], seg = 96, crease = 0.6) {
  const geo = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const g = smooth(geo.rotateY(Math.PI), undefined, crease);
  return clean(g);
}

// Partie d'un volume fermé située au-dessus (`keep` = 1) ou au-dessous (-1) de `at` sur un axe (0 x, 1 y, 2 z).
// La coupe doit être convexe : elle est refermée en éventail.
export function slice(geo: THREE.BufferGeometry, axis: 0 | 1 | 2, at: number, keep: 1 | -1) {
  const p = geo.getAttribute("position").array, P: number[] = [], rim = new Map<string, number[]>();
  for (let i = 0; i < p.length; i += 9) {
    const tri = [0, 3, 6].map((k) => [p[i + k], p[i + k + 1], p[i + k + 2]]), out: number[][] = [];
    for (let j = 0; j < 3; j++) {
      const a = tri[j], b = tri[(j + 1) % 3], da = (a[axis] - at) * keep, db = (b[axis] - at) * keep;
      if (da > 0) out.push(a);
      if (da > 0 === db > 0) continue;
      // Toujours calculé dans le même sens : les deux triangles voisins trouvent le même point.
      const [u, v, du, dv] = da < db ? [a, b, da, db] : [b, a, db, da], t = du / (du - dv);
      const q = u.map((c, k) => (k === axis ? at : c + (v[k] - c) * t));
      out.push(q);
      rim.set(q.map((c) => c.toFixed(4)).join(), q);
    }
    for (let j = 1; j + 1 < out.length; j++) P.push(...out[0], ...out[j], ...out[j + 1]);
  }
  const ring = [...rim.values()], u = (axis + 1) % 3, v = (axis + 2) % 3;
  const mid = [0, 1, 2].map((k) => ring.reduce((s, q) => s + q[k], 0) / ring.length);
  const turn = (q: number[]) => Math.atan2(q[v] - mid[v], q[u] - mid[u]);
  ring.sort((a, b) => (turn(b) - turn(a)) * keep);
  ring.forEach((q, i) => P.push(...mid, ...q, ...ring[(i + 1) % ring.length]));
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
}

// Retire les triangles d'aire nulle (pôles des tours de révolution).
export function clean(geo: THREE.BufferGeometry) {
  const p = geo.getAttribute("position").array as Float32Array, n = geo.getAttribute("normal").array as Float32Array;
  const P: number[] = [], N: number[] = [];
  const same = (a: number, b: number) => Math.abs(p[a] - p[b]) + Math.abs(p[a + 1] - p[b + 1]) + Math.abs(p[a + 2] - p[b + 2]) < 1e-5;
  for (let i = 0; i < p.length; i += 9) {
    if (same(i, i + 3) || same(i + 3, i + 6) || same(i, i + 6)) continue;
    for (let j = i; j < i + 9; j++) {
      P.push(p[j]);
      N.push(n[j]);
    }
  }
  geo.dispose();
  return new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(P, 3))
    .setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
}
