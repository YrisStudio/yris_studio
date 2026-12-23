// De l'idée au colis, en quatre temps réglés par le défilement de la page :
// le plan en tranches, l'impression couche par couche, l'objet fini, puis la boîte qui se ferme.
import * as THREE from "three";
import { fitLine, paintLine, type Face } from "./font";
import { Stage, type Player } from "./engine";
import { forge, forget } from "./forge";
import { Item } from "./items";
import type { Built, ModelInput } from "./models";
import { corners, fit } from "./player";
import { extrude, lathe, rounded } from "./shapes";

const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
const span = (p: number, a: number, b: number) => clamp((p - a) / (b - a), 0, 1);

/* ---------- Tranches : le vrai contour de la pièce à une hauteur donnée ---------- */

export class Slicer {
  private p: Float32Array;
  readonly top: number;
  constructor(geos: THREE.BufferGeometry[]) {
    const flat = geos.map((g) => (g.index ? g.toNonIndexed() : g).getAttribute("position").array as Float32Array);
    this.p = new Float32Array(flat.reduce((n, a) => n + a.length, 0));
    let o = 0, top = 0;
    for (const a of flat) {
      this.p.set(a, o);
      o += a.length;
    }
    for (let i = 1; i < this.p.length; i += 3) top = Math.max(top, this.p[i]);
    this.top = top;
  }
  // Boucles fermées [x, z, x, z…], de la plus longue à la plus courte.
  at(y: number) {
    const { p } = this, next = new Map<number, [number, number, number]>();
    const key = (x: number, z: number) => Math.round(x * 50 + 32768) * 65536 + Math.round(z * 50 + 32768);
    for (let i = 0; i < p.length; i += 9) {
      const a = p[i + 1] > y, b = p[i + 4] > y, c = p[i + 7] > y;
      if (a === b && b === c) continue;
      // L'arête seule de son côté donne le sens du segment : la matière reste toujours du même côté.
      const lone = a === b ? 2 : b === c ? 0 : 1, up = [a, b, c][lone];
      const V = (k: number) => i + ((lone + k) % 3) * 3;
      const cut = (m: number, n: number) => {
        const t = (y - p[m + 1]) / (p[n + 1] - p[m + 1]);
        return [p[m] + (p[n] - p[m]) * t, p[m + 2] + (p[n + 2] - p[m + 2]) * t];
      };
      let s = cut(V(0), V(1)), e = cut(V(0), V(2));
      if (up) [s, e] = [e, s];
      const ks = key(s[0], s[1]), ke = key(e[0], e[1]);
      if (ks !== ke) next.set(ks, [ke, s[0], s[1]]);
    }
    const loops: number[][] = [];
    while (next.size) {
      const loop: number[] = [];
      let k: number | undefined = next.keys().next().value;
      while (k !== undefined) {
        const n = next.get(k);
        if (!n) break;
        next.delete(k);
        loop.push(n[1], n[2]);
        k = n[0];
      }
      if (loop.length > 8) loops.push(loop);
    }
    return loops.sort((a, b) => b.length - a.length);
  }
}

/* ---------- Tête d'impression et cordon de plastique chaud ---------- */

const BEADS = 5200;

class Head {
  readonly group = new THREE.Group();
  readonly bead: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private pos = new THREE.BufferAttribute(new Float32Array(BEADS * 18), 3).setUsage(THREE.DynamicDrawUsage);
  private col = new THREE.BufferAttribute(new Float32Array(BEADS * 18), 3).setUsage(THREE.DynamicDrawUsage);
  private glow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor() {
    const mat = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, y = 0) => {
      const o = new THREE.Mesh(g, m);
      o.position.y = y;
      o.castShadow = true;
      this.group.add(o);
      return o;
    };
    add(lathe([[0, 0], [0.9, 0], [4.6, 5.4], [4.6, 7], [0, 7]], 40), mat("#d8a24a", 0.24, 1));
    add(new THREE.CylinderGeometry(6.4, 6.4, 5, 6), mat("#d8a24a", 0.3, 1), 9.5);
    add(extrude(rounded(30, 20, 4), 13, { bevel: 1, both: true }).rotateX(-Math.PI / 2), mat("#26292a", 0.65), 12);
    const shell = mat("#eceeec", 0.38);
    add(extrude(rounded(52, 46, 11), 62, { bevel: 3, both: true }).rotateX(-Math.PI / 2), shell, 27);
    this.glow = add(extrude(rounded(26, 5, 2.5), 0.6).translate(0, 44, 23), new THREE.MeshBasicMaterial({ color: "#4ade80", toneMapped: false })) as typeof this.glow;
    this.glow.castShadow = false;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", this.pos);
    g.setAttribute("color", this.col);
    this.bead = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
    this.bead.frustumCulled = false;
  }

  // Trace la couche à la hauteur y, la buse étant à la fraction s du parcours. Renvoie sa position.
  layer(loops: number[][], y: number, s: number, color: THREE.Color) {
    let total = 0;
    for (const l of loops) for (let i = 0; i < l.length; i += 2) total += Math.hypot(l[(i + 2) % l.length] - l[i], l[(i + 3) % l.length] - l[i + 1]);
    const now = s * total, P = this.pos.array, C = this.col.array;
    let run = 0, n = 0, x = 0, z = 0;
    const hot = new THREE.Color("#ffd9a0"), c = new THREE.Color();
    for (const l of loops) {
      for (let i = 0; i < l.length && n < BEADS; i += 2) {
        const ax = l[i], az = l[i + 1], bx = l[(i + 2) % l.length], bz = l[(i + 3) % l.length], d = Math.hypot(bx - ax, bz - az) || 1;
        if (run <= now && run + d >= now) {
          x = ax + ((bx - ax) * (now - run)) / d;
          z = az + ((bz - az) * (now - run)) / d;
        }
        run += d;
        let age = now - run;
        if (age < 0) age += total;
        const heat = Math.exp(-age / 26), nx = (-(bz - az) / d) * 0.55, nz = ((bx - ax) / d) * 0.55;
        c.copy(color).multiplyScalar(1.12).lerp(hot, Math.min(1, heat * 0.95 + 0.06));
        const o = n++ * 18;
        P.set([ax - nx, y - 0.25, az - nz, bx - nx, y - 0.25, bz - nz, bx, y + 0.45, bz, ax - nx, y - 0.25, az - nz, bx, y + 0.45, bz, ax, y + 0.45, az], o);
        for (let k = 0; k < 6; k++) C.set([c.r, c.g, c.b], o + k * 3);
      }
    }
    this.pos.needsUpdate = this.col.needsUpdate = true;
    this.bead.geometry.setDrawRange(0, n * 6);
    return { x, z };
  }
  pulse(now: number, on: number) {
    this.glow.material.color.set("#4ade80").multiplyScalar(0.55 + on * (0.45 + 0.35 * Math.sin(now * 4)));
  }
}

/* ---------- Carton ---------- */

const BOX = { w: 122, h: 116, t: 3 };

class Parcel {
  readonly group = new THREE.Group();
  private flaps: { hinge: THREE.Group; axis: "x" | "z"; dir: number; from: number }[] = [];
  private tape: THREE.Mesh;
  private label: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private sheet = document.createElement("canvas");

  constructor() {
    const { w, h, t } = BOX, kraft = new THREE.MeshStandardMaterial({ color: "#c99f6e", roughness: 0.86 }), inside = new THREE.MeshStandardMaterial({ color: "#b98f60", roughness: 0.92 });
    const wall = (bw: number, bh: number, bd: number, x: number, y: number, z: number, to: THREE.Object3D = this.group, m: THREE.Material | THREE.Material[] = kraft) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      to.add(o);
      return o;
    };
    wall(w - t, t, w - t, 0, t / 2, 0, this.group, inside);
    wall(w, h, t, 0, h / 2, w / 2 - t / 2);
    wall(w, h, t, 0, h / 2, -w / 2 + t / 2);
    wall(t, h, w - 2 * t, w / 2 - t / 2, h / 2, 0);
    wall(t, h, w - 2 * t, -w / 2 + t / 2, h / 2, 0);
    // Rabats : les deux petits d'abord, puis les deux grands par-dessus.
    for (const [axis, dir, from] of [["z", 1, 0], ["z", -1, 0.05], ["x", -1, 0.3], ["x", 1, 0.38]] as ["x" | "z", number, number][]) {
      const hinge = new THREE.Group(), side = axis === "x", lift = side ? t * 0.55 : 0;
      hinge.position.set(side ? 0 : (dir * w) / 2 - dir * 0.6, h + lift, side ? (-dir * w) / 2 + dir * 0.6 : 0);
      if (side) wall(w, t * 0.5, w / 2 - 0.4, 0, t * 0.25, (dir * w) / 4, hinge);
      else wall(w / 2 - 8, t * 0.5, w - 7, (-dir * w) / 4, t * 0.25, 0, hinge);
      this.group.add(hinge);
      this.flaps.push({ hinge, axis, dir, from });
    }
    this.tape = wall(w + 1.4, 0.7, 26, 0, h + t * 1.1 + 0.4, 0, this.group, new THREE.MeshStandardMaterial({ color: "#3ddc77", roughness: 0.35 }));
    for (const s of [1, -1]) wall(0.7, 30, 26, s * (w / 2 + 0.35), -15, 0, this.tape, this.tape.material as THREE.Material).position.y = -15.4;
    this.sheet.width = 640;
    this.sheet.height = 400;
    const map = new THREE.CanvasTexture(this.sheet);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    this.label = new THREE.Mesh(new THREE.PlaneGeometry(72, 45), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
    this.label.position.set(0, h * 0.5, w / 2 + 0.3);
    this.label.receiveShadow = true;
    this.group.add(this.label);
  }

  write(face: Face, name: string) {
    const c = this.sheet.getContext("2d")!, W = 640, H = 400;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#fbfbf9";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#3ddc77";
    c.fillRect(0, 0, W, 26);
    const text = (t: string, size: number, y: number, color: string) => {
      const l = fitLine(face, t, size, W - 90);
      c.setTransform(1, 0, 0, -1, 0, H);
      c.fillStyle = color;
      paintLine(c, face, l, W / 2, y, 1);
    };
    text("Pour", 58, 288, "#5f6763");
    text(name, 176, 168, "#121614");
    text("Imprimé dans notre atelier", 30, 48, "#5f6763");
    this.label.material.map!.needsUpdate = true;
  }

  close(k: number, tape: number) {
    for (const f of this.flaps) {
      const e = smooth(k, f.from, f.from + 0.55), a = (1 - e) * 2.15;
      if (f.axis === "x") f.hinge.rotation.x = f.dir > 0 ? -a : a;
      else f.hinge.rotation.z = f.dir > 0 ? -a : a;
    }
    this.tape.visible = tape > 0.001;
    this.tape.scale.x = Math.max(0.001, tape);
  }
}

/* ---------- Mise en scène ---------- */

export class StoryPlayer implements Player {
  readonly stage: Stage;
  aspect = 1;
  ready = false; // rien à montrer tant que le premier objet n'est pas sorti de l'atelier
  private late = 0; // images à dessiner avant de se reposer
  private goal = 0; // avancement voulu, de 0 à 1 (défilement)
  // Vrai s'il y a quelque chose à redessiner.
  seek(goal: number) {
    const moved = goal !== this.goal;
    this.goal = goal;
    return moved;
  }
  private p = 0;
  private item = new Item({ printing: true, props: false });
  private slicer: Slicer | null = null;
  private plan = new THREE.Group();
  private planMat = new THREE.LineBasicMaterial({ color: "#1fae5b", transparent: true, toneMapped: false });
  private planCut = { value: -1 };
  private head = new Head();
  private parcel = new Parcel();
  private bed = new THREE.Group();
  private last = -1;
  private spin = 0;
  private loops: number[][] = [];
  private loopY = -1;
  private color = new THREE.Color("#22a04b");
  private cam = { cx: 0, cy: 0, cz: 0 };

  constructor(env: THREE.Texture) {
    this.stage = new Stage(env);
    const s = this.stage.scene;
    s.add(this.item.group, this.plan, this.head.group, this.head.bead, this.parcel.group, this.bed);
    const plate = new THREE.Mesh(extrude(rounded(188, 188, 12), 4, { bevel: 1 }).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#363c3a", roughness: 0.78 }));
    plate.position.y = -4;
    plate.receiveShadow = plate.castShadow = true;
    const grid: number[] = [];
    for (let k = -80; k <= 80; k += 20) grid.push(k, 0.06, -84, k, 0.06, 84, -84, 0.06, k, 84, 0.06, k);
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(grid, 3)), new THREE.LineBasicMaterial({ color: "#59615e" }));
    this.bed.add(plate, lines);
    // Les tranches du plan s'effacent à mesure que la matière les remplace.
    this.planMat.onBeforeCompile = (sh) => {
      sh.uniforms.uPlan = this.planCut;
      sh.vertexShader = sh.vertexShader.replace("void main() {", "varying float vY;\nvoid main() {\nvY = position.y;");
      sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying float vY;\nuniform float uPlan;\nvoid main() {\nif (vY < uPlan) discard;");
    };
    this.stage.light(new THREE.Vector3(0, 60, 0), 150, true);
    this.stage.floor.position.y = -4;
  }

  set(face: Face, name: string) {
    const input: ModelInput = { model: "pot", text: name || "Léa", text2: "", note: "", shape: "facettes", size: "", values: { torsion: "45", relief: "62" } };
    this.late = Infinity;
    forge({ who: this, face, input, done: (b) => this.fill(b, face, input), near: () => this.stage.seen });
  }

  private fill(built: Built, face: Face, input: ModelInput) {
    this.item.show(built, face, input, { base: "#22a04b", letters: "#f2f2ee" });
    this.slicer = new Slicer(built.parts.map((q) => q.geo));
    this.parcel.write(face, input.text);
    this.plan.children.forEach((c) => (c as THREE.LineSegments).geometry.dispose());
    this.plan.clear();
    const pts: number[] = [];
    for (let y = 0.6; y < this.slicer.top; y += 3.3)
      for (const l of this.slicer.at(y)) for (let i = 0; i < l.length; i += 2) pts.push(l[i], y, l[i + 1], l[(i + 2) % l.length], y, l[(i + 3) % l.length]);
    const seg = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)), this.planMat);
    seg.userData.noContact = true;
    this.plan.add(seg);
    this.last = -1;
    this.loopY = -1;
    this.late = 2;
    this.ready = true;
  }

  tick(dt: number, now: number) {
    const { stage, item, head, parcel, slicer } = this;
    if (!slicer) return false;
    this.p += (this.goal - this.p) * (1 - Math.exp(-dt * 7));
    if (Math.abs(this.goal - this.p) < 0.0004) this.p = this.goal;
    const p = this.p, H = slicer.top;
    const build = span(p, 0.1, 0.62), park = smooth(p, 0.61, 0.68), pack = span(p, 0.7, 1);
    const printing = build > 0 && build < 1;
    let busy = item.tick(dt, now, false) || printing || this.p !== this.goal || this.late-- > 0;
    if (this.last !== p || item.moved) stage.shadowsDirty = true;
    item.moved = false;
    this.last = p;

    // Plan en tranches, puis impression.
    const cut = build * (H + 0.3);
    this.planMat.opacity = 0.85 * (1 - park);
    this.planCut.value = cut;
    this.plan.visible = build < 1;
    item.u.uCut.value = build >= 1 ? 1e6 : cut;
    item.group.visible = build > 0;
    if (build <= 0) item.u.uCut.value = -1;
    head.bead.visible = printing;
    this.spin = (this.spin + dt * 0.55) % 1;
    let hx = 0, hz = 0;
    if (printing) {
      if (Math.abs(this.loopY - cut) > 0.18) {
        this.loops = slicer.at(Math.min(cut, H - 0.05));
        this.loopY = cut;
      }
      const at = head.layer(this.loops, cut, this.spin, this.color);
      hx = at.x;
      hz = at.z;
      stage.shadowsDirty = true;
    }
    const down = smooth(p, 0.04, 0.1) * (1 - park);
    head.group.visible = p < 0.7;
    head.group.position.set(hx * down, cut + 0.4 + (1 - down) * 150, hz * down);
    head.pulse(now, printing ? 1 : 0);

    // Emballage : l'objet se lève, la boîte arrive, il s'y pose, les rabats se ferment.
    const rise = smooth(pack, 0, 0.2) - smooth(pack, 0.34, 0.56), slide = smooth(pack, 0.08, 0.32), shut = span(pack, 0.54, 0.86), tape = smooth(pack, 0.86, 0.97);
    item.group.position.y = rise * 138 + smooth(pack, 0.34, 0.56) * BOX.t;
    item.group.rotation.y = smooth(p, 0.62, 0.71) * Math.PI * 2;
    parcel.group.visible = pack > 0.05;
    parcel.group.position.set((1 - slide) * 330, 0, 0);
    parcel.close(shut, tape);
    if (shut >= 1) item.group.visible = false;
    const bedOut = smooth(pack, 0.02, 0.26);
    this.bed.position.set(-bedOut * 420, 0, 0);
    this.bed.visible = bedOut < 0.99;
    stage.floor.position.y = -4 * (1 - bedOut);

    // Caméra : plongeante sur le plateau, puis de face devant le colis.
    const e = smooth(p, 0.62, 0.95), az = -0.42 + 0.2 * e + 0.12 * Math.sin(p * 5), el = 0.42 - 0.12 * e;
    const cam = stage.camera;
    cam.fov = 19;
    // Le cadre s'ouvre pendant l'emballage, puis se resserre sur le colis fermé.
    const open = smooth(pack, 0, 0.16) - smooth(pack, 0.46, 0.8), R = 74 + 22 * smooth(pack, 0, 0.3);
    const box = new THREE.Box3(new THREE.Vector3(-R, -4, -R), new THREE.Vector3(R, 150 - 26 * e + 78 * open, R));
    const f = fit(cam, corners(box, true), az, el, this.aspect, 0.94), k = this.cam.cz ? 1 - Math.exp(-dt * 8) : 1;
    for (const q of ["cx", "cy", "cz"] as const) this.cam[q] += (f[q] - this.cam[q]) * k;
    if (Math.abs(f.cz - this.cam.cz) > 0.05) busy = true;
    const { cx, cy, cz } = this.cam, ce = Math.cos(el), se = Math.sin(el), sa = Math.sin(az), ca = Math.cos(az);
    cam.position.set(cx * ca - cy * sa * se + cz * sa * ce, cy * ce + cz * se, -cx * sa - cy * ca * se + cz * ca * ce);
    cam.rotation.set(-el, az, 0, "YXZ");
    cam.near = cz * 0.3;
    cam.far = cz * 5;
    cam.updateProjectionMatrix();
    return busy;
  }

  dispose() {
    forget(this);
    this.item.dispose();
    for (const g of [this.plan, this.head.group, this.head.bead, this.parcel.group, this.bed])
      g.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) (m as THREE.Material).dispose();
        }
      });
  }
}
