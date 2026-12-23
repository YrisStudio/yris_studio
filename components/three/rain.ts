// Pluie de petits objets imprimés sur la table (cœurs, fleurs, flocons…) pour les grands jours de l'année.
import * as THREE from "three";
import type { Confetti } from "@/lib/moments";
import { ellipse, extrude, flake, heart, star } from "./shapes";

const TAU = Math.PI * 2, THICK = 3.2;

// Contour en coordonnées polaires.
function polar(r: (a: number) => number, sx = 1, sy = 1, n = 90) {
  return new THREE.Shape(Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, k = r(a);
    return new THREE.Vector2(Math.cos(a) * k * sx, Math.sin(a) * k * sy);
  }));
}

function outline(kind: Confetti): THREE.Shape {
  if (kind === "coeur") return heart(17);
  if (kind === "etoile") return star(9.5, 0, 0, 0.5, 0.5);
  if (kind === "flocon") return flake(10.5);
  if (kind === "oeuf") return ellipse(0, 0, 6.4, 8.6);
  if (kind === "crayon") return new THREE.Shape([[-2.4, -12], [2.4, -12], [2.4, 7], [0.5, 12], [-0.5, 12], [-2.4, 7]].map(([x, y]) => new THREE.Vector2(x, y)));
  if (kind === "fleur") {
    const s = polar((a) => 5.4 + 4.2 * Math.abs(Math.cos(a * 2.5)) ** 0.8);
    s.holes.push(new THREE.Path().absarc(0, 0, 2, 0, TAU, true));
    return s;
  }
  // Citrouille : côtes arrondies et une queue.
  return polar((a) => {
    const up = Math.abs(a - Math.PI / 2);
    return up < 0.16 ? 11.5 : 8 + 0.9 * Math.abs(Math.sin(a * 4));
  }, 1.12, 0.92, 140);
}

type Bit = { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; spin: THREE.Vector3; yaw: number; wait: number; rest: number };

export class Rain {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;
  private bits: Bit[] = [];
  private t = 0;

  // free : endroits de la table où rien n'est posé.
  start(kind: Confetti, tints: string[], count: number, spread: { x: number; z0: number; z1: number }, free: (x: number, z: number) => boolean) {
    this.clear();
    const geo = extrude(outline(kind), THICK, { bevel: 0.7, curve: 10 }).translate(0, 0, -THICK / 2).rotateX(-Math.PI / 2);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.48 }), count);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const color = new THREE.Color();
    this.bits = Array.from({ length: count }, (_, i) => {
      let x = 0, z = 0;
      for (let k = 0; k < 40; k++) {
        x = (Math.random() * 2 - 1) * spread.x;
        z = spread.z0 + Math.random() * (spread.z1 - spread.z0);
        if (free(x, z)) break;
      }
      mesh.setColorAt(i, color.set(tints[i % tints.length]));
      return {
        p: new THREE.Vector3(x, 330 + Math.random() * 130, z),
        v: new THREE.Vector3((Math.random() - 0.5) * 26, -60, (Math.random() - 0.5) * 18),
        q: new THREE.Quaternion().random(),
        spin: new THREE.Vector3().randomDirection().multiplyScalar(2 + Math.random() * 4),
        yaw: Math.random() * TAU,
        wait: Math.random() * 1.5,
        rest: -1,
      };
    });
    this.mesh = mesh;
    this.t = 0;
    this.group.add(mesh);
    this.write();
  }

  private write() {
    const m = new THREE.Matrix4(), s = new THREE.Vector3();
    this.bits.forEach((b, i) => {
      // Au bout de neuf secondes, les petits objets s'effacent l'un après l'autre.
      const k = b.wait > 0 ? 0 : 1 - THREE.MathUtils.smoothstep(this.t, 9 + (i % 12) * 0.08, 9.5 + (i % 12) * 0.08);
      this.mesh!.setMatrixAt(i, m.compose(b.p, b.q, s.setScalar(Math.max(k, 1e-4))));
    });
    this.mesh!.instanceMatrix.needsUpdate = true;
  }

  tick(dt: number) {
    if (!this.mesh) return false;
    this.t += dt;
    const turn = new THREE.Quaternion(), flat = new THREE.Quaternion(), e = new THREE.Euler();
    for (const b of this.bits) {
      if ((b.wait -= dt) > 0) continue;
      if (b.rest < 0) {
        b.v.y -= 560 * dt;
        b.v.multiplyScalar(Math.exp(-dt * 0.9));
        b.p.addScaledVector(b.v, dt);
        const w = b.spin.length();
        b.q.premultiply(turn.setFromAxisAngle(b.spin.clone().normalize(), w * dt));
        if (b.p.y < THICK / 2 + 3 && b.v.y < 0) {
          b.v.set(b.v.x * 0.5, -b.v.y * 0.24, b.v.z * 0.5);
          b.p.y = THICK / 2 + 3;
          if (b.v.y < 34) b.rest = 0;
        }
      } else if (b.rest < 1) {
        // Il se couche à plat, puis ne bouge plus.
        b.rest = Math.min(1, b.rest + dt * 3.4);
        b.q.slerp(flat.setFromEuler(e.set(0, b.yaw, 0)), 1 - Math.exp(-dt * 16));
        b.p.y += (THICK / 2 - b.p.y) * (1 - Math.exp(-dt * 16));
      }
    }
    this.write();
    if (this.t > 10.6) {
      this.clear();
      return true;
    }
    return this.t < 5 || this.t > 9;
  }

  clear() {
    if (!this.mesh) return;
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
    this.group.clear();
    this.mesh = null;
  }
}
