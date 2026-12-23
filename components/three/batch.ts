// La même pièce en série : une, dix, cinquante, cent. La caméra recule à mesure que la table se remplit.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Stage, type Player } from "./engine";
import { pla, plaUniforms } from "./material";
import { corners, fit } from "./player";
import { extrude, hole, rounded } from "./shapes";

const DX = 58, DZ = 46, W = 40, D = 28, H = 34, T = 4.5;
// Colonne, rangée, nombre de colonnes, nombre de rangées : chaque série contient la précédente.
export const SERIES = [
  { n: 1, at: [4, 5, 1, 1] },
  { n: 10, at: [2, 4, 5, 2] },
  { n: 50, at: [0, 3, 10, 5] },
  { n: 100, at: [0, 0, 10, 10] },
];

// Équerre de fixation : une semelle percée, un dos percé, deux goussets.
function bracket() {
  const sole = rounded(W, D, 4);
  for (const x of [-11, 11]) sole.holes.push(hole(x, 4, 2.7));
  const back = rounded(W, H, 4, 0, H / 2);
  back.holes.push(hole(0, 21, 7.2));
  for (const x of [-13.5, 13.5]) back.holes.push(hole(x, 27.5, 1.9));
  const rib = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(16, 0), new THREE.Vector2(0, 19)]);
  const parts = [
    extrude(sole, T, { bevel: 0.6, curve: 16 }).rotateX(-Math.PI / 2),
    extrude(back, T, { bevel: 0.6, both: true, curve: 20 }).translate(0, 0, -D / 2),
    ...[-W / 2 + 0.8, W / 2 - 3.8].map((x) => extrude(rib, 3, { bevel: 0.4, both: true }).rotateY(-Math.PI / 2).translate(x + 3, T - 0.4, -D / 2 + T - 0.4)),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const all = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return all;
}

const inside = (c: number, r: number, [c0, r0, nc, nr]: number[]) => c >= c0 && c < c0 + nc && r >= r0 && r < r0 + nr;
const frame = ([c0, r0, nc, nr]: number[]) => [
  (c0 - 4.5) * DX - W / 2,
  (c0 + nc - 1 - 4.5) * DX + W / 2,
  (r0 - 4.5) * DZ - D / 2,
  (r0 + nr - 1 - 4.5) * DZ + D / 2,
];

export class BatchPlayer implements Player {
  readonly stage: Stage;
  aspect = 1;
  level = 0; // rang dans SERIES
  still = false; // sans animation : la série apparaît complète
  fill(level: number) {
    this.level = level;
  }
  private mesh: THREE.InstancedMesh;
  private cells: { x: number; z: number; c: number; r: number; from: number; k: number }[] = [];
  private view = frame(SERIES[0].at);
  private shown = -1;
  private clock = 0;

  constructor(env: THREE.Texture, private foot = 0) {
    this.stage = new Stage(env);
    this.mesh = new THREE.InstancedMesh(bracket(), pla("#22a04b", plaUniforms(), { axis: "y" }), 100);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.stage.scene.add(this.mesh);
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) this.cells.push({ x: (c - 4.5) * DX, z: (r - 4.5) * DZ, c, r, from: 0, k: 0 });
  }

  height = 0;

  tick(dt: number) {
    const { at } = SERIES[this.level], goal = frame(at);
    if (this.shown !== this.level) {
      // Les nouvelles pièces sortent de la table en vague, depuis celles qui sont déjà là.
      const old = SERIES[Math.max(0, this.shown)].at, ox = (old[0] + (old[2] - 1) / 2 - 4.5) * DX, oz = (old[1] + (old[3] - 1) / 2 - 4.5) * DZ;
      this.clock = 0;
      for (const p of this.cells) p.from = this.shown < 0 ? 0 : 0.12 + Math.hypot(p.x - ox, p.z - oz) * 0.0032;
      this.shown = this.level;
    }
    this.clock += dt;
    let moving = false;
    const m = new THREE.Matrix4();
    this.cells.forEach((p, i) => {
      const want = inside(p.c, p.r, at) ? 1 : 0;
      if (this.still) p.k = want;
      else if (!want) p.k = Math.max(0, p.k - dt * 5);
      else if (this.clock > p.from) p.k = Math.min(1, p.k + dt * 2.1);
      if (p.k !== want) moving = true;
      // La pièce monte couche par couche, puis se pose.
      const k = p.k, up = 1 - (1 - k) ** 3;
      m.makeScale(k ? 1 : 0, Math.max(1e-4, up), k ? 1 : 0).setPosition(p.x, 0, p.z);
      this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;

    const ease = this.still ? 1 : 1 - Math.exp(-dt * 3.4);
    goal.forEach((g, i) => {
      const d = g - this.view[i];
      this.view[i] = Math.abs(d) < 0.05 ? g : this.view[i] + d * ease;
      if (this.view[i] !== g) moving = true;
    });
    const [x0, x1, z0, z1] = this.view;
    const c = new THREE.Vector3((x0 + x1) / 2, H * 0.35, (z0 + z1) / 2), r = Math.hypot(x1 - x0, z1 - z0, H) / 2;
    this.stage.light(c, r * 1.06, true, new THREE.Vector3(-0.7, 1.3, 0.62));
    const wide = THREE.MathUtils.clamp((r - 28) / 300, 0, 1), cam = this.stage.camera;
    const az = -0.52 - wide * 0.06, el = 0.42 + wide * 0.24;
    cam.fov = 20;
    const { pos, cz } = fit(cam, corners(new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, H, z1)), false), az, el, this.aspect, Math.min(0.95, (this.aspect < 1.3 ? 0.9 : 0.8) + wide * 0.12), this.height ? this.foot / this.height : 0);
    cam.position.copy(pos);
    cam.rotation.set(-el, az, 0, "YXZ");
    cam.near = cz * 0.25;
    cam.far = cz * 6;
    cam.updateProjectionMatrix();
    return moving;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
