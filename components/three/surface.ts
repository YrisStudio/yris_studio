// Surfaces tournées à rayon variable (pot, sculpture de voix), construites rangée par rangée.
// Assez rapide pour suivre un curseur : positions et normales sont calculées directement, sans passe de lissage.
import * as THREE from "three";

export type Row = { y: number; r: Float32Array | number; turn?: number }; // rayon par colonne, décalage angulaire de la rangée

export class Skin {
  private P: number[] = [];
  private N: number[] = [];
  private I: number[] = [];
  constructor(readonly nu: number) {}

  private put(row: Row, i: number, out: number[]) {
    const r = typeof row.r === "number" ? row.r : row.r[((i % this.nu) + this.nu) % this.nu];
    const a = (i / this.nu) * Math.PI * 2 + (row.turn ?? 0);
    out[0] = Math.sin(a) * r;
    out[1] = row.y;
    out[2] = Math.cos(a) * r;
    return r;
  }

  // Bande lisse. Les rangées avancent : centre du dessous, bord, montée, bord, centre du dessus.
  band(rows: Row[]) {
    const { nu, P, N, I } = this, first = P.length / 3, m = rows.length;
    const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], d = [0, 0, 0], p = [0, 0, 0];
    const pole = rows.map((r) => r.r === 0);
    for (let j = 0; j < m; j++) {
      // Au centre d'un disque ou d'un dôme, la normale est verticale.
      const k = pole[j] ? (j ? j - 1 : 1) : j;
      for (let i = 0; i < nu; i++) {
        this.put(rows[j], i, p);
        P.push(p[0], p[1], p[2]);
        this.put(rows[k], i + 1, a);
        this.put(rows[k], i - 1, b);
        this.put(rows[Math.min(k + 1, m - 1)], i, c);
        this.put(rows[Math.max(k - 1, 0)], i, d);
        const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
        const y = uz * vx - ux * vz;
        let x = uy * vz - uz * vy, z = ux * vy - uy * vx;
        if (pole[j]) x = z = 0;
        const l = Math.hypot(x, y, z) || 1;
        N.push(x / l, y / l, z / l);
      }
    }
    for (let j = 0; j < m - 1; j++) {
      for (let i = 0; i < nu; i++) {
        const q = first + j * nu, i2 = (i + 1) % nu;
        const A = q + i, B = q + i2, C = q + nu + i2, D = q + nu + i;
        if (!pole[j]) I.push(A, B, C);
        if (!pole[j + 1]) I.push(A, C, D);
      }
    }
    return this;
  }

  // Bande à facettes : chaque triangle garde sa pente, les arêtes restent vives.
  // `flat` donne de vraies faces planes ; sinon la facette suit l'arrondi et se fond dans une zone lisse.
  facets(rows: Row[], other: (i: number, j: number) => boolean, flat = false) {
    const { nu, P, N, I } = this;
    const V = [0, 1, 2].map(() => [0, 0, 0]);
    const tri = (q: [number, number][]) => {
      const [A, B, C] = q.map(([i, j], n) => {
        const r = this.put(rows[j], i, V[n]);
        return { a: (i / nu) * Math.PI * 2 + (rows[j].turn ?? 0), y: rows[j].y, r };
      });
      const [p0, p1, p2] = V;
      if (flat) {
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
        for (const v of V) {
          I.push(P.length / 3);
          P.push(v[0], v[1], v[2]);
          N.push(x / l, y / l, z / l);
        }
        return;
      }
      const a1 = B.a - A.a, y1 = B.y - A.y, r1 = B.r - A.r, a2 = C.a - A.a, y2 = C.y - A.y, r2 = C.r - A.r;
      const det = a1 * y2 - a2 * y1 || 1e-9, ra = (r1 * y2 - r2 * y1) / det, ry = (a1 * r2 - a2 * r1) / det;
      [A, B, C].forEach((v, n) => {
        const s = Math.sin(v.a), c = Math.cos(v.a);
        const x = v.r * s - ra * c, y = -v.r * ry, z = v.r * c + ra * s, l = Math.hypot(x, y, z) || 1;
        I.push(P.length / 3);
        P.push(V[n][0], V[n][1], V[n][2]);
        N.push(x / l, y / l, z / l);
      });
    };
    for (let j = 0; j < rows.length - 1; j++) {
      for (let i = 0; i < nu; i++) {
        const a: [number, number] = [i, j], b: [number, number] = [i + 1, j], c: [number, number] = [i + 1, j + 1], d: [number, number] = [i, j + 1];
        if (other(i, j)) {
          tri([a, b, d]);
          tri([b, c, d]);
        } else {
          tri([a, b, c]);
          tri([a, c, d]);
        }
      }
    }
    return this;
  }

  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.N, 3));
    g.setIndex(this.I);
    return g;
  }
}

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
