// Un objet vivant sur scène : ses pièces, ses matières et son mouvement propre
// (chaîne qui se balance, crayons qui sautillent quand le pot change, bougie qui vacille).
import * as THREE from "three";
import type { Face } from "./font";
import { LINK } from "./chain";
import { LANTERN, lanternMap } from "./lantern";
import { pla, plaUniforms } from "./material";
import type { Built, Color, ModelInput } from "./models";
import { POT } from "./pot";
import { lathe } from "./shapes";

export type Look = { base: string; letters: string; iris?: boolean };

const plain = (color: THREE.ColorRepresentation, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

// Boule de craspedia : des dizaines de petits fleurons serrés. Faite une fois, partagée par tous les vases.
let flower: THREE.BufferGeometry | null = null;
function craspedia() {
  if (flower) return flower;
  const head = new THREE.IcosahedronGeometry(1, 12), p = head.getAttribute("position");
  const seeds = Array.from({ length: 170 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 170, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
  const v = new THREE.Vector3(), known = new Map<number, number>(); // chaque sommet sert à six triangles
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const key = Math.round(v.x * 5e3 + 5e3) * 1e8 + Math.round(v.y * 5e3 + 5e3) * 1e4 + Math.round(v.z * 5e3 + 5e3);
    let k = known.get(key);
    if (k === undefined) {
      let near = -1;
      for (const [x, y, z] of seeds) near = Math.max(near, x * v.x + y * v.y + z * v.z);
      known.set(key, (k = 0.93 + 0.09 * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.acos(Math.min(1, near)) / 0.17) ** 2))));
    }
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  head.computeVertexNormals();
  head.userData.shared = true;
  return (flower = head);
}

export class Item {
  readonly group = new THREE.Group(); // origine : posé sur la table, ou accroché au clou
  readonly u = plaUniforms();
  readonly box = new THREE.Box3();
  built: Built | null = null;
  hang = false;
  moved = true; // l'ombre est à refaire
  night = 0; // 0 : jour, 1 : allumé (visé)
  private body = new THREE.Group();
  private props = new THREE.Group();
  private mats!: Record<Color, THREE.MeshStandardMaterial>;
  private want: Record<Color, THREE.Color> = { base: new THREE.Color(), letters: new THREE.Color(), skin: new THREE.Color("#f4f3ee") };
  private kind = "";
  private pop = 0;
  private popV = 0;
  private chain: Chain | null = null;
  private pens: { mesh: THREE.Object3D; y: number; off: number; v: number }[] = [];
  private flame: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;

  // rest : la chaîne pend droite au départ, au lieu d'être un peu inclinée.
  constructor(private opts: { props?: boolean; printing?: boolean; still?: boolean; rest?: boolean } = {}) {
    this.group.add(this.body, this.props);
  }

  // Met en scène un objet sorti de l'atelier (forge.ts). Sans `look`, il garde ses couleurs.
  show(built: Built, face: Face, input: ModelInput, look?: Look) {
    const first = !this.built;
    if (this.kind !== input.model) this.stageFor(input.model);
    this.free();
    this.built = built;
    if (look) this.colors(look);
    if (first) (["base", "letters", "skin"] as const).forEach((c) => this.mats[c].color.copy(this.want[c]));
    const mesh = (geo: THREE.BufferGeometry, c: Color) => {
      const m = new THREE.Mesh(geo, this.mats[c]);
      m.castShadow = m.receiveShadow = true;
      return m;
    };
    if (built.links) {
      this.chain ??= new Chain();
      this.chain.links(
        this.body,
        built.links.map((l) => {
          const g = new THREE.Group();
          for (const p of l.parts) {
            const m = mesh(p.geo, p.color);
            m.position.y = -l.pivot;
            g.add(m);
          }
          return g;
        }),
        built.links.map((l, i) => (i === built.links!.length - 1 ? l.pivot + 6 : l.next)),
        this.opts.rest ? 0 : 0.16,
      );
      const h = built.h;
      this.box.set(new THREE.Vector3(-LINK.size / 2 - 2, -h, -2), new THREE.Vector3(LINK.size / 2 + 2, 9, 7));
    } else {
      for (const p of built.parts) this.body.add(mesh(p.geo, p.color));
      this.box.makeEmpty();
      for (const p of built.parts) {
        if (!p.geo.boundingBox) p.geo.computeBoundingBox();
        this.box.union(p.geo.boundingBox!);
      }
      if (built.flat) {
        this.body.rotation.x = -Math.PI / 2;
        this.box.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
      }
      if (input.model === "pot" && this.opts.props) this.box.max.y = 158;
      if (input.model === "voix" && this.opts.props) {
        // Trois craspedias : des boules jaunes sur tige, posées à la bonne hauteur du vase.
        this.props.position.y = built.h;
        this.box.max.y = built.h + 62;
      }
    }
    if (input.model === "photophore") {
      this.u.uMap.value?.dispose();
      this.u.uMap.value = lanternMap(face, input.text, input.shape);
    }
    if (!first && !this.opts.still) {
      this.popV += 1.6;
      this.pens.forEach((d, i) => (d.v ||= 95 + i * 22));
    }
    this.moved = true;
  }

  colors(look: Look) {
    this.want.base.set(look.base);
    this.want.letters.set(look.letters);
    this.u.uTint.value.set(look.base);
    this.u.uIris.value = look.iris ? 1 : 0;
  }

  private stageFor(model: ModelInput["model"]) {
    this.kind = model;
    const printing = this.opts.printing;
    const axis = ["porte-cles", "patte", "medaille", "porte", "chaine"].includes(model) ? "z" : "y";
    const glow = model === "photophore";
    this.mats = {
      base: pla("#fff", this.u, { axis, printing, glow: glow ? "inner" : undefined }),
      letters: pla("#fff", this.u, { axis, printing }),
      skin: pla("#fff", this.u, { axis, printing, glow: glow ? "skin" : undefined }),
    };
    this.hang = model === "chaine";
    if (this.hang) {
      // Clou de laiton et petit anneau : mise en scène, pas dans le colis.
      const brass = plain("#c9a35c", 0.28, 1);
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 24, 24).rotateX(Math.PI / 2), brass);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 16).scale(1, 1, 0.6), brass);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.75, 16, 48).rotateY(Math.PI / 2 - 0.35), brass);
      peg.position.set(0, 9.4, -4);
      cap.position.set(0, 9.4, 8);
      ring.position.set(0, 3.6, 2.4);
      for (const m of [peg, cap, ring]) m.castShadow = true;
      this.props.add(peg, cap, ring);
    }
    if (model === "pot" && this.opts.props) this.pencils();
    if (model === "voix" && this.opts.props) this.flowers();
    if (glow) {
      const led = new THREE.Mesh(lathe([[0, 0], [18, 0], [18.6, 0.6], [18.6, 15.4], [18, 16], [14, 16], [13, 14.6], [0, 14.6]], 64), plain("#f2f1ec", 0.35));
      led.position.y = LANTERN.floor;
      const pts = Array.from({ length: 15 }, (_, i) => {
        const t = i / 14;
        return new THREE.Vector2(Math.max(0.001, 3.6 * Math.sin(Math.PI * t ** 0.62) * (1 - 0.25 * t)), t * 15);
      });
      this.flame = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshBasicMaterial({ color: "#fff3dc", toneMapped: false }));
      this.flame.position.y = LANTERN.floor + 14.6;
      this.props.add(led, this.flame);
    }
  }

  private pencils() {
    const list: [number, number, number, string][] = [
      [0.5, 146, 9, "#1f9d57"], [-0.75, 158, 12, "#f0b429"], [2.3, 150, 8, "#e4572e"], [-2.4, 162, 11, "#2d6cdf"],
    ];
    list.forEach(([dir, len, back, color]) => {
      const g = new THREE.Group();
      const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.y = y;
        m.castShadow = m.receiveShadow = true;
        g.add(m);
      };
      const paint = plain(color, 0.32);
      paint.flatShading = true;
      add(new THREE.CylinderGeometry(3.7, 3.7, len - 17, 6), paint, (len - 17) / 2);
      add(new THREE.CylinderGeometry(1, 3.55, 12, 24), plain("#dfb98a", 0.75), len - 17 + 6);
      add(new THREE.ConeGeometry(1, 5, 20), plain(color, 0.5), len - 5 + 2.5);
      // Du fond du pot, à l'opposé, jusqu'au bord où le crayon s'appuie.
      const foot = new THREE.Vector3(-Math.sin(dir) * back, POT.floor + 1, -Math.cos(dir) * back);
      const rim = new THREE.Vector3(Math.sin(dir) * (POT.r - POT.wall - 4.4), POT.h, Math.cos(dir) * (POT.r - POT.wall - 4.4));
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rim.sub(foot).normalize());
      g.position.copy(foot);
      this.props.add(g);
      this.pens.push({ mesh: g, y: foot.y, off: 0, v: 0 });
    });
  }

  private flowers() {
    const stem = plain("#8a9a63", 0.7), ball = plain("#f0b414", 0.85), head = craspedia();
    for (const [x, y, z, r] of [[-19, 43, 6, 9.6], [9, 53, -8, 8.6], [20, 27, 9, 7.8]]) {
      const top = new THREE.Vector3(x, y, z);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-x * 0.5, -95, -z * 0.5), new THREE.Vector3(x * 0.28, -8, z * 0.28), top);
      const s = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 1.05, 10), stem);
      const b = new THREE.Mesh(head, ball);
      b.position.copy(top);
      b.scale.setScalar(r);
      b.rotation.set(x, y, z);
      s.castShadow = b.castShadow = b.receiveShadow = true;
      this.props.add(s, b);
    }
  }

  // Attrape la chaîne au point donné (repère de l'objet), ou la relâche.
  grab(p: THREE.Vector3 | null) {
    this.chain?.grab(p);
  }
  brush(p: THREE.Vector3, vx: number, vy: number) {
    return this.chain?.brush(p, vx, vy) ?? false;
  }
  // Petite poussée, pour lancer le balancement.
  nudge() {
    this.chain?.nudge();
  }
  get loose() {
    return !!this.chain;
  }

  tick(dt: number, now: number, idle: boolean) {
    let busy = false;
    if (!this.built) return busy;
    for (const c of ["base", "letters"] as const) {
      const a = this.mats[c].color, b = this.want[c];
      if (Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) > 0.004) {
        a.lerp(b, 1 - Math.exp(-dt * 9));
        busy = true;
      }
    }
    if (this.pop || this.popV) {
      this.popV += (-this.pop * 420 - this.popV * 20) * dt;
      this.pop += this.popV * dt;
      if (Math.abs(this.pop) < 0.0004 && Math.abs(this.popV) < 0.01) this.pop = this.popV = 0;
      const k = 1 + this.pop;
      this.body.scale.set(1 / Math.sqrt(k), 1 / Math.sqrt(k), 1 / Math.sqrt(k));
      if (this.hang) this.body.scale.setScalar(1);
      else if (this.built?.flat) this.body.scale.set(1 + this.pop * 0.4, 1 + this.pop * 0.4, k);
      else this.body.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
      busy = this.moved = true;
    }
    for (const d of this.pens) {
      if (!d.v) continue;
      busy = this.moved = true;
      d.v -= 1500 * dt;
      d.off += d.v * dt;
      if (d.off < 0) {
        d.off = 0;
        d.v = d.v < -60 ? d.v * -0.3 : 0;
      }
      d.mesh.position.y = d.y + d.off;
    }
    if (this.chain && this.chain.tick(dt, now, idle)) busy = this.moved = true;
    const n = this.u.uNight;
    if (this.flame) {
      if (Math.abs(n.value - this.night) > 0.002) {
        n.value += (this.night - n.value) * (1 - Math.exp(-dt * 3.2));
        busy = true;
      } else n.value = this.night;
      const f = n.value > 0.01 ? 1 + 0.045 * Math.sin(now * 9.1) + 0.035 * Math.sin(now * 14.7 + 1) + 0.03 * Math.sin(now * 23.3 + 2) : 1;
      this.u.uFlame.value.set(Math.sin(now * 3.1) * 0.7, LANTERN.flame + Math.sin(now * 5.3) * 0.4, Math.cos(now * 2.3) * 0.7, f);
      this.flame.scale.set(1, 0.94 + 0.08 * f * Math.sin(now * 7), 1);
      this.flame.material.color.setRGB(0.95 + n.value * 1.6, 0.9 + n.value * 0.9, 0.82 + n.value * 0.15);
      if (idle && n.value > 0.01) busy = true;
    }
    return busy;
  }

  private free() {
    for (const c of [...this.body.children]) {
      c.traverse((o) => {
        if (o instanceof THREE.Mesh && !o.geometry.userData.shared) o.geometry.dispose();
      });
      this.body.remove(c);
    }
  }

  dispose() {
    this.free();
    this.props.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        if (!o.geometry.userData.shared) o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    if (this.mats) Object.values(this.mats).forEach((m) => m.dispose());
    this.u.uMap.value?.dispose();
    this.group.removeFromParent();
  }
}

/* ---------- Chaîne : points reliés par des tiges rigides, articulations limitées à 30° ---------- */

const BEND = 0.52;

class Chain {
  private x: number[] = [];
  private y: number[] = [];
  private px: number[] = [];
  private py: number[] = [];
  private len: number[] = [];
  private nodes: THREE.Group[] = [];
  private held: { i: number; x: number; y: number } | null = null;
  private yaw = 0;
  private yawV = 0;
  private spare = 0;
  private parent: THREE.Group | null = null;

  links(parent: THREE.Group, nodes: THREE.Group[], len: number[], tilt: number) {
    this.parent = parent;
    const had = this.x.length;
    this.nodes = nodes;
    this.len = len;
    parent.add(...nodes);
    // Les maillons déjà là gardent leur mouvement ; les nouveaux arrivent au bout.
    this.x.length = this.y.length = this.px.length = this.py.length = Math.min(had, nodes.length + 1);
    if (!had) [this.x[0], this.y[0], this.px[0], this.py[0]] = [0, 0, 0, 0];
    for (let i = this.x.length; i <= nodes.length; i++) {
      const lean = had ? 0 : tilt;
      this.x[i] = this.x[i - 1] + Math.sin(lean) * len[i - 1];
      this.y[i] = this.y[i - 1] - Math.cos(lean) * len[i - 1];
      this.px[i] = this.x[i] - (had ? 0.5 : 0);
      this.py[i] = this.y[i];
    }
    this.held = null;
    this.pose();
  }

  grab(p: THREE.Vector3 | null) {
    if (!p) {
      this.held = null;
      return;
    }
    if (this.held) {
      this.held.x = p.x;
      this.held.y = p.y;
      return;
    }
    let best = 1, d = Infinity;
    for (let i = 1; i < this.x.length; i++) {
      const e = Math.hypot(this.x[i] - p.x, this.y[i] - p.y);
      if (e < d) [best, d] = [i, e];
    }
    this.held = { i: best, x: p.x, y: p.y };
  }

  nudge() {
    for (let i = 1; i < this.x.length; i++) this.px[i] -= (0.5 * i) / this.x.length;
  }

  // Le curseur qui passe donne un petit élan.
  brush(p: THREE.Vector3, vx: number, vy: number) {
    let hit = false;
    for (let i = 1; i < this.x.length; i++) {
      const d = Math.hypot(this.x[i] - p.x, this.y[i] - p.y);
      if (d > 15) continue;
      const k = (1 - d / 15) * 0.006;
      this.px[i] -= Math.max(-4, Math.min(4, vx * k));
      this.py[i] -= Math.max(-2, Math.min(2, vy * k * 0.4));
      this.yawV += Math.max(-3, Math.min(3, vx * 0.004));
      hit = true;
    }
    return hit;
  }

  tick(dt: number, now: number, idle: boolean) {
    const { x, y, px, py, len, held } = this, n = x.length, h = 1 / 120;
    this.spare = Math.min(this.spare + dt, 0.05);
    let energy = 0;
    while (this.spare >= h) {
      this.spare -= h;
      const wind = idle ? (Math.sin(now * 0.9) + 0.6 * Math.sin(now * 1.7 + 1)) * 26 : 0;
      for (let i = 1; i < n; i++) {
        const vx = (x[i] - px[i]) * 0.9945, vy = (y[i] - py[i]) * 0.9945;
        px[i] = x[i];
        py[i] = y[i];
        x[i] += vx + wind * h * h * (i / n);
        y[i] += vy - 2700 * h * h;
        energy += vx * vx;
      }
      for (let k = 0; k < 14; k++) {
        if (held) {
          x[held.i] += (held.x - x[held.i]) * 0.35;
          y[held.i] += (held.y - y[held.i]) * 0.35;
        }
        for (let i = 0; i < n - 1; i++) {
          const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], d = Math.hypot(dx, dy) || 1, e = (d - len[i]) / d;
          const w = i ? 0.5 : 0;
          x[i] += dx * e * w;
          y[i] += dy * e * w;
          x[i + 1] -= dx * e * (1 - w);
          y[i + 1] -= dy * e * (1 - w);
        }
        for (let i = 0; i < n - 2; i++) {
          const a = Math.atan2(x[i + 1] - x[i], y[i] - y[i + 1]), b = Math.atan2(x[i + 2] - x[i + 1], y[i + 1] - y[i + 2]);
          let r = b - a;
          r -= Math.round(r / (Math.PI * 2)) * Math.PI * 2;
          if (Math.abs(r) <= BEND) continue;
          const t = b - (r - Math.sign(r) * BEND) * 0.6;
          x[i + 2] = x[i + 1] + Math.sin(t) * len[i + 1];
          y[i + 2] = y[i + 1] - Math.cos(t) * len[i + 1];
        }
      }
      this.yawV += (-this.yaw * 9 - this.yawV * 1.5) * h;
      this.yaw += this.yawV * h;
    }
    this.pose();
    return idle || !!held || energy > 1e-4 || Math.abs(this.yawV) > 0.01;
  }

  private pose() {
    this.nodes.forEach((g, i) => {
      g.position.set(this.x[i], this.y[i], 0);
      g.rotation.z = Math.atan2(this.x[i + 1] - this.x[i], this.y[i] - this.y[i + 1]);
    });
    if (this.parent) this.parent.rotation.y = this.yaw;
  }
}
