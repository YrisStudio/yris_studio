// Un objet, une caméra : cadrage automatique, rotation au doigt, balancement au repos, jour et nuit.
import * as THREE from "three";
import type { Face } from "./font";
import type { Built, ModelInput } from "./models";
import { Stage, type Player } from "./engine";
import { forget } from "./forge";
import { Item, type Look } from "./items";
import { LANTERN } from "./lantern";
import type { PlaUniforms } from "./material";

const TAU = Math.PI * 2;
const ease = (a: number, b: number, dt: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k));

// Place la caméra pour que tous les points tiennent dans l'image, vus sous l'angle (az, el).
// foot : part de la hauteur à laisser libre en bas, pour un bouton posé sur la scène.
export function fit(cam: THREE.PerspectiveCamera, pts: THREE.Vector3[], az: number, el: number, aspect: number, margin: number, foot = 0) {
  const ce = Math.cos(el), se = Math.sin(el), sa = Math.sin(az), ca = Math.cos(az);
  const T = Math.tan((cam.fov * Math.PI) / 360), ty = T * margin, tx = ty * aspect, by = T * Math.max(0.2, margin - foot * 2);
  let x1 = -Infinity, x2 = -Infinity, y1 = -Infinity, y2 = -Infinity;
  for (const p of pts) {
    const x = p.x * ca - p.z * sa, y = -p.x * sa * se + p.y * ce - p.z * ca * se, z = p.x * sa * ce + p.y * se + p.z * ca * ce;
    x1 = Math.max(x1, x / tx + z);
    x2 = Math.max(x2, -x / tx + z);
    y1 = Math.max(y1, y / ty + z);
    y2 = Math.max(y2, -y / by + z);
  }
  const cz = Math.max((x1 + x2) / 2, (ty * y1 + by * y2) / (ty + by)), cx = ((x1 - x2) * tx) / 2, cy = (ty * (y1 - cz) + by * (cz - y2)) / 2;
  return { cx, cy, cz, pos: new THREE.Vector3(cx * ca - cy * sa * se + cz * sa * ce, cy * ce + cz * se, -cx * sa - cy * ca * se + cz * ca * ce) };
}

export function corners(box: THREE.Box3, round: boolean) {
  const out: THREE.Vector3[] = [], { min, max } = box;
  if (round) {
    const cx = (min.x + max.x) / 2, cz = (min.z + max.z) / 2, r = Math.max(max.x - min.x, max.z - min.z) / 2;
    for (let i = 0; i < 16; i++) for (const y of [min.y, max.y]) out.push(new THREE.Vector3(cx + Math.sin((i / 16) * TAU) * r, y, cz + Math.cos((i / 16) * TAU) * r));
  } else for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) out.push(new THREE.Vector3(x, y, z));
  return out;
}

/* ---------- Lumière du photophore sur la table ---------- */

export class Glow {
  readonly group = new THREE.Group();
  private table: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private halo: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(u: PlaUniforms) {
    const mat = (vertexShader: string, fragmentShader: string) =>
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: vertexShader.replace("void main(){", "varying vec4 q; void main(){").replace(/\}$/, "q = gl_Position; }"),
        fragmentShader: fragmentShader.replace("void main(){", "varying vec4 q; void main(){"),
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        toneMapped: false,
      });
    // La lumière meurt avant le bord de l'image : la scène peut être posée directement sur la page.
    const edge = "vec2 s = q.xy / q.w; c *= smoothstep(1., .55, abs(s.x)) * smoothstep(-1., -.6, s.y) * smoothstep(1., .35, s.y); ";
    const end = edge + "c = c / (1. + .35 * c); c = pow(c, vec3(1. / 2.2)); gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0., 1.)); }";
    this.table = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2),
      mat(
        "varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        `uniform sampler2D uMap; uniform float uNight; uniform vec3 uTint; uniform vec4 uFlame; varying vec2 p;
        void main(){
          float d = max(length(p), ${LANTERN.r}.);
          float a = atan(p.x, p.y) / 6.2831853 + .5, y = uFlame.y * (1. - ${LANTERN.r}. / d);
          // Plus on s'éloigne, plus la tache est floue : la flamme n'est pas un point.
          float soft = mix(.35, 2.6, smoothstep(45., 210., d)), hole = 0.;
          for (int i = 0; i < 24; i++) {
            float t = float(i) * 2.399963, r = sqrt((float(i) + .5) / 24.) * soft;
            hole += texture2D(uMap, vec2(a + cos(t) * r / 245., (y + sin(t) * r) / 100.)).g;
          }
          hole *= step(1., y) / 24.;
          float fall = pow(1. + (d * d) / 3800., -1.25);
          vec3 flame = vec3(1., .62, .3) * uFlame.w;
          vec3 c = flame * hole * fall * 5.2 + flame * mix(uTint, vec3(1.), .3) * exp(-(d - ${LANTERN.r}.) / 48.) * .11;
          c *= uNight * smoothstep(780., 260., d);
          ${end}`,
      ),
    );
    this.table.position.y = 0.05;
    this.table.renderOrder = -0.5;
    this.halo = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 520),
      mat(
        "varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        `uniform float uNight; uniform vec3 uTint; uniform vec4 uFlame; varying vec2 p;
        void main(){
          float d = length(p * vec2(1., .92));
          vec3 c = vec3(1., .6, .28) * mix(uTint, vec3(1.), .35) * (exp(-d * d * 11.) * .055 + exp(-d * 4.) * .02) * smoothstep(1., .55, d) * uNight * uFlame.w;
          ${end}`,
      ),
    );
    this.halo.material.depthTest = false;
    this.halo.renderOrder = -3;
    this.halo.position.y = 52;
    for (const m of [this.table, this.halo]) m.userData.noContact = true;
    this.group.add(this.table, this.halo);
  }
  update(cam: THREE.Camera, night: number) {
    this.group.visible = night > 0.004;
    this.halo.quaternion.copy(cam.quaternion);
  }
  dispose() {
    for (const m of [this.table, this.halo]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}

/* ---------- Lecteur d'un objet ---------- */

type Pose = { az: number; el: number; fov: number; sway: number; margin: number };
const POSES: Record<string, Pose> = {
  flat: { az: 0, el: 1.02, fov: 22, sway: 0.24, margin: 0.8 },
  porte: { az: 0, el: 1.08, fov: 22, sway: 0.2, margin: 0.84 },
  chaine: { az: 0.1, el: 0.05, fov: 20, sway: 0.14, margin: 0.88 },
  croises: { az: -Math.PI / 4, el: 0.12, fov: 8, sway: 0, margin: 0.8 },
  pot: { az: -0.16, el: 0.3, fov: 20, sway: 0.4, margin: 0.86 },
  photophore: { az: -0.12, el: 0.26, fov: 20, sway: 0.42, margin: 0.74 },
  urne: { az: -0.14, el: 0.2, fov: 20, sway: 0.42, margin: 0.82 },
  plaque: { az: -0.3, el: 0.3, fov: 18, sway: 0.4, margin: 0.8 },
  duo: { az: -0.26, el: 0.2, fov: 18, sway: 0.42, margin: 0.82 },
};
const ROUND = new Set(["pot", "photophore", "urne"]);

// Image fixe affichée avant la 3D : centre et côté du carré, en pixels de la vue.
export type Still = { x: number; y: number; s: number };
export const FADE = 0.5; // durée du fondu entre l'image fixe et la 3D, en secondes (voir Frame)

export type PlayerOptions = { idle?: boolean; still?: boolean; props?: boolean; margin?: number; foot?: number };

export class ObjectPlayer implements Player {
  readonly stage: Stage;
  readonly item: Item;
  idle: boolean;
  aspect = 1;
  height = 0; // hauteur de la vue, en pixels
  from: Still | null = null; // la caméra part du cadrage de cette image, puis glisse vers le sien
  // Prénoms croisés : côté montré (0 ou 1), ou alternance automatique.
  face: 0 | 1 | null = null;
  night = false;
  private pose: Pose = POSES.flat;
  private pts: THREE.Vector3[] = [];
  private yaw = 0;
  private pitch = 0;
  private yawV = 0;
  private held = false;
  private rest = 0; // secondes depuis le dernier geste
  private shown = false;
  private t = 0; // secondes depuis l'apparition à l'écran
  private az = 0;
  private el = 0;
  private cam = { cx: 0, cy: 0, cz: 0 };
  private fresh = true;
  private glow: Glow | null = null;
  private model = "";

  constructor(env: THREE.Texture, readonly opts: PlayerOptions = {}) {
    this.stage = new Stage(env);
    this.idle = !!opts.idle;
    this.item = new Item({ props: opts.props ?? true, still: opts.still });
    this.stage.scene.add(this.item.group);
  }

  // La 3D vient d'apparaître dans la page : l'horloge du mouvement démarre.
  begin() {
    this.shown = true;
  }

  // Balancement au repos, lumière éteinte, côté montré.
  play(idle: boolean, night: boolean, side: 0 | 1 | null) {
    this.idle = idle;
    this.night = night;
    this.face = side;
  }

  show(built: Built, face: Face, input: ModelInput, look?: Look) {
    const { stage, item } = this;
    item.show(built, face, input, look);
    const flat = !!item.built?.flat;
    this.pose = POSES[input.model] ?? POSES.flat;
    this.pts = corners(item.box, ROUND.has(input.model));
    const c = item.box.getCenter(new THREE.Vector3()), r = item.box.getSize(new THREE.Vector3()).length() / 2;
    if (item.hang) {
      stage.floor.rotation.set(0, 0, 0);
      stage.floor.position.set(0, 0, -19);
      stage.light(c, r, false, new THREE.Vector3(-0.55, 0.62, 1.1));
    } else {
      stage.floor.rotation.set(-Math.PI / 2, 0, 0);
      // Vu de dessus, le grand panneau du plafond passe côté spectateur : les couleurs ne blanchissent pas.
      stage.scene.environmentRotation.set(flat ? 0.75 : 0, 0, 0);
      stage.floor.position.set(0, -0.02, 0);
      stage.light(c, r, true, flat ? new THREE.Vector3(-0.85, 1.15, -0.35) : undefined);
    }
    if (input.model === "photophore" && !this.glow) {
      this.glow = new Glow(item.u);
      stage.scene.add(this.glow.group);
    }
    if (this.model !== input.model) {
      this.model = input.model;
      this.fresh = true;
      this.az = this.pose.az;
      this.el = this.pose.el;
    }
  }

  // Gestes, en fraction de la largeur de la vue.
  drag(dx: number, dy: number) {
    this.held = true;
    this.rest = 0;
    this.yaw -= dx * 3.6;
    this.yawV = -dx * 3.6 * 60;
    this.pitch = Math.min(0.55, Math.max(-0.32, this.pitch + dy * 1.6));
  }
  release() {
    this.held = false;
    this.rest = 0;
  }
  // Direction du regard vers un point de l'image (−1 à 1), dans le plan de la chaîne.
  aim(nx: number, ny: number) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(nx, ny), this.stage.camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -2), new THREE.Vector3());
  }

  // Le cadrage de l'image fixe, prise dans un carré : l'objet a la même taille, au même endroit de la vue.
  private poster({ x, y, s }: Still, A: number, E: number) {
    const cam = this.stage.camera, T = Math.tan((cam.fov * Math.PI) / 360), H = this.height;
    const z = this.pts.map((p) => (p.x * Math.sin(A) + p.z * Math.cos(A)) * Math.cos(E) + p.y * Math.sin(E));
    const back = Math.min(...z), z0 = back + (Math.max(...z) - back) * 0.7;
    const q = fit(cam, this.pts, A, E, 1, this.pose.margin), u = (2 * T * (q.cz - z0)) / s; // millimètres par pixel
    return { cx: q.cx + u * ((H * this.aspect) / 2 - x), cy: q.cy + u * (y - H / 2), cz: z0 + (u * H) / (2 * T) };
  }

  tick(dt: number, now: number) {
    const { stage, item, pose, from } = this;
    if (this.shown) this.t += dt;
    this.rest += dt;
    const fading = !!from && this.t < FADE, t = from ? Math.max(0, this.t - FADE) : this.t;
    item.night = this.night ? 1 : 0;
    let busy = item.tick(fading ? 0 : dt, now, this.idle); // la chaîne attend la fin du fondu pour se balancer
    if (item.moved) {
      item.moved = false;
      stage.shadowsDirty = true;
    }
    if (!this.held && (this.yawV || this.yaw || this.pitch)) {
      // Élan, puis retour en douceur à la pose de départ.
      this.yaw += this.yawV * dt;
      this.yawV *= Math.exp(-dt * 3.2);
      if (this.rest > 2.4) {
        this.yaw = ease(this.yaw, Math.round(this.yaw / TAU) * TAU, dt, 2.2);
        this.pitch = ease(this.pitch, 0, dt, 2.2);
      }
      if (this.rest > 2.4 && Math.abs(this.yaw - Math.round(this.yaw / TAU) * TAU) < 0.002 && Math.abs(this.pitch) < 0.002) this.yaw = this.pitch = this.yawV = 0;
      busy = true;
    }
    let az = pose.az, el = pose.el;
    if (this.model === "croises") {
      const side = this.face ?? (this.idle ? (Math.floor(t / 3.6) % 2) : 0);
      az = side ? Math.PI / 4 : -Math.PI / 4;
      if (this.opts.still || fading) az = -0.62;
    } else if (this.idle) {
      az += Math.sin(t * 0.5) * pose.sway;
      el += Math.sin(t * 0.37) * 0.035;
    }
    const was = this.az;
    this.az = this.fresh ? az : ease(this.az, az, dt, this.model === "croises" ? 2.6 : 5);
    this.el = this.fresh ? el : ease(this.el, el, dt, 5);
    if (Math.abs(this.az - az) > 0.0015 || Math.abs(was - this.az) > 1e-4) busy = true;
    if (this.idle || fading) busy = true;

    const cam = stage.camera;
    if (cam.fov !== pose.fov) {
      cam.fov = pose.fov;
      cam.updateProjectionMatrix();
    }
    const A = this.az + this.yaw, E = Math.min(1.45, Math.max(0.03, this.el + this.pitch));
    const f = fading ? this.poster(from, A, E) : fit(cam, this.pts, A, E, this.aspect, this.opts.margin ?? pose.margin, this.height ? (this.opts.foot ?? 0) / this.height : 0);
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * (from && this.t < FADE + 1.5 ? 4 : 8));
    for (const q of ["cx", "cy", "cz"] as const) {
      const d = (f[q] - this.cam[q]) * k;
      this.cam[q] += d;
      if (Math.abs(d) > 0.004) busy = true;
    }
    const { cx, cy, cz } = this.cam, ce = Math.cos(E), se = Math.sin(E), sa = Math.sin(A), ca = Math.cos(A);
    cam.position.set(cx * ca - cy * sa * se + cz * sa * ce, cy * ce + cz * se, -cx * sa - cy * ca * se + cz * ca * ce);
    cam.rotation.set(-E, A, 0, "YXZ");
    cam.near = Math.max(5, cz * 0.2);
    cam.far = cz * 6;
    cam.updateProjectionMatrix();

    const n = item.u.uNight.value;
    stage.scene.environmentIntensity = 0.92 * (1 - 0.955 * n);
    stage.key.intensity = 2.1 * (1 - 0.985 * n);
    if (stage.contact) stage.contact.mesh.material.opacity = 0.6 * (1 - 0.4 * n);
    stage.floor.material.opacity = 0.17 * (1 - n);
    this.glow?.update(cam, n);
    this.fresh = false;
    return busy;
  }

  dispose() {
    forget(this);
    this.glow?.dispose();
    this.item.dispose();
  }
}
