// La pièce introuvable : deux engrenages. Celui de droite a perdu des dents ; on le remplace par un neuf, imprimé.
import * as THREE from "three";
import { Stage, type Player } from "./engine";
import { pla, plaUniforms } from "./material";
import { corners, fit } from "./player";
import { extrude, hole, lathe, rounded } from "./shapes";

const TAU = Math.PI * 2, N = 16, M = 5, R = (N * M) / 2, STEP = TAU / N, H = 15;

function gear(broken: boolean) {
  const pts: THREE.Vector2[] = [];
  const at = (r: number, a: number) => pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  for (let i = 0; i < N; i++) {
    const a = i * STEP, lost = broken && i >= 7 && i <= 9;
    if (lost) {
      // Dents arrachées : il ne reste que des moignons irréguliers.
      const j = [0.34, 0.12, 0.5][i - 7];
      at(R - M * 1.2, a - STEP * 0.3);
      at(R - M * (1.1 - j), a - STEP * 0.17);
      at(R - M * (0.95 - j * 0.4), a - STEP * 0.02);
      at(R - M * (1.25 - j * 1.1), a + STEP * 0.12);
      at(R - M * 1.2, a + STEP * 0.3);
      continue;
    }
    at(R - M * 1.2, a - STEP * 0.3);
    at(R - M * 0.1, a - STEP * 0.235);
    at(R + M * 0.6, a - STEP * 0.17);
    at(R + M * 0.95, a - STEP * 0.1);
    at(R + M * 0.95, a + STEP * 0.1);
    at(R + M * 0.6, a + STEP * 0.17);
    at(R - M * 0.1, a + STEP * 0.235);
    at(R - M * 1.2, a + STEP * 0.3);
  }
  const s = new THREE.Shape(pts);
  s.holes.push(hole(0, 0, 5.2));
  for (let i = 0; i < 5; i++) s.holes.push(hole(Math.cos((i / 5) * TAU + 0.3) * 20, Math.sin((i / 5) * TAU + 0.3) * 20, 6.4));
  return extrude(s, H, { bevel: 0.7, curve: 14 }).rotateX(-Math.PI / 2);
}

export class GearPlayer implements Player {
  readonly stage: Stage;
  aspect = 1;
  private fixed = false;
  repair(fixed: boolean) {
    this.fixed = fixed;
  }
  private u = plaUniforms();
  private a = new THREE.Group();
  private old = new THREE.Group();
  private neu = new THREE.Group();
  private k = 0; // 0 : pièce cassée en place, 1 : pièce neuve
  private turn = 2.2; // au départ, les dents cassées sont tournées vers nous
  private slip = 0;
  private pts: THREE.Vector3[];

  constructor(env: THREE.Texture) {
    this.stage = new Stage(env);
    const s = this.stage.scene;
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      to.add(o);
      return o;
    };
    const std = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const whole = gear(false);
    mesh(whole, std("#9aa1a0", 0.34, 0.85), this.a);
    mesh(gear(true), std("#d9cdaa", 0.62), this.old);
    mesh(whole, pla("#22a04b", this.u, { axis: "y" }), this.neu);
    const base = mesh(extrude(rounded(R * 4 + 34, R * 2 + 30, 26), 7, { bevel: 1.2, curve: 20 }).rotateX(-Math.PI / 2).translate(0, -8, 0), std("#e9ebea", 0.6), s);
    base.castShadow = true;
    const pin = lathe([[0, 0], [4.7, 0], [4.7, H + 5], [3.7, H + 6], [0, H + 6]], 40), steel = std("#7d8583", 0.3, 0.9);
    for (const x of [-R, R]) mesh(pin, steel, s).position.set(x, -1, 0);
    this.a.position.x = -R;
    s.add(this.a, this.old, this.neu);
    this.stage.floor.position.y = -8;
    const c = new THREE.Vector3(0, 0, 0);
    this.stage.light(c, 105, true, new THREE.Vector3(-0.6, 1.2, 0.5));
    this.pts = corners(new THREE.Box3(new THREE.Vector3(-R * 2 - 16, -8, -R - 14), new THREE.Vector3(R * 2 + 16, H + 6, R + 14)), false);
  }

  tick(dt: number) {
    const { stage, old, neu } = this;
    this.k += ((this.fixed ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 4.2));
    const k = this.k, S = THREE.MathUtils.smoothstep;
    // L'ancienne pièce se soulève et s'en va, la neuve descend sur l'axe.
    const out = S(k, 0.02, 0.5), into = S(k, 0.45, 0.98);
    this.turn += dt * 0.7 * (into > 0.9 || out < 0.05 ? 1 : 0.25);
    this.a.rotation.y = this.turn;
    const mate = -this.turn + STEP / 2;
    // Avec des dents en moins, la roue patine un tour sur deux et n'entraîne plus rien.
    const gapAt = ((((-mate - Math.PI) % TAU) + TAU) % TAU) / TAU;
    const free = Math.abs(gapAt - 0.5) < 0.1 ? 1 : 0;
    this.slip += ((free ? Math.sin(this.turn * 26) * 0.05 : 0) - this.slip) * (1 - Math.exp(-dt * 18));
    old.position.set(R + out * 96, out * 120, -out * 40);
    old.rotation.set(out * 0.9, mate + this.slip, out * 0.5);
    old.scale.setScalar(Math.max(1e-3, 1 - S(k, 0.3, 0.55)));
    neu.position.set(R, (1 - into) * 130, 0);
    neu.rotation.set((1 - into) * -0.5, mate, 0);
    neu.scale.setScalar(Math.max(1e-3, S(k, 0.42, 0.62)));
    old.visible = k < 0.56;
    neu.visible = k > 0.42;
    stage.shadowsDirty = true;

    const cam = stage.camera, az = -0.24, el = 0.72;
    cam.fov = 18;
    const { pos, cz } = fit(cam, this.pts, az, el, this.aspect, 0.84);
    cam.position.copy(pos);
    cam.rotation.set(-el, az, 0, "YXZ");
    cam.near = cz * 0.3;
    cam.far = cz * 5;
    cam.updateProjectionMatrix();
    return true;
  }

  dispose() {
    this.stage.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) (m as THREE.Material).dispose();
    });
  }
}
