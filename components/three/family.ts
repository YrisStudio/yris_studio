// Scène d'accueil : les quatre objets vedettes réunis sur une table, tous avec le prénom tapé par le visiteur.
import * as THREE from "three";
import type { Face } from "./font";
import { Stage, type Player } from "./engine";
import { forge, forget } from "./forge";
import { Item, type Look } from "./items";
import type { Built, ModelInput } from "./models";
import { crossText } from "./crossed";
import { corners, FADE, fit, Glow } from "./player";
import { Rain } from "./rain";
import { lathe } from "./shapes";
import type { Confetti } from "@/lib/moments";

type Member = { id: string; item: Item; at: [number, number, number]; tight: [number, number, number]; turn: number; lift: number; liftV: number; hot: boolean };
type Cast = { id: string; input: (name: string) => ModelInput; look: Look; at: [number, number, number]; tight: [number, number, number]; turn: number };

const plan = (model: ModelInput["model"], text: string, more: Partial<ModelInput> = {}): ModelInput => ({ model, text, text2: "", note: "", shape: "", size: "", values: {}, ...more });

// L'autre côté des prénoms croisés : un prénom de même longueur, pour une rangée bien remplie.
const PAIR = ["", "M", "Jo", "Tom", "Hugo", "Louis", "Arthur", "Camille", "Victoire", "Alexandre", "Christophe"];
const PAIR2 = ["", "J", "Lo", "Léa", "Emma", "Alice", "Louise", "Gabriel", "Baptiste", "Charlotte", "Bernadette"];
const partner = (n: string) => {
  const a = crossText(n), k = Math.min(10, a.length);
  return crossText(PAIR[k]) === a ? PAIR2[k] : PAIR[k];
};

// Position en mm sur une image large, puis sur un écran de téléphone.
const CAST: Cast[] = [
  { id: "pot", at: [-112, 0, -14], tight: [-50, 0, 40], turn: 0.06, look: { base: "#22a04b", letters: "#f2f2ee" }, input: (n) => plan("pot", n, { shape: "facettes", values: { torsion: "45", relief: "62" } }) },
  { id: "photophore", at: [112, 0, -22], tight: [62, 0, 10], turn: -0.04, look: { base: "#f77f00", letters: "#f77f00" }, input: (n) => plan("photophore", n, { shape: "etoiles" }) },
  { id: "prenoms-croises", at: [-2, 0, 66], tight: [22, 0, 112], turn: Math.PI / 4, look: { base: "#f2f2ee", letters: "#d62828" }, input: (n) => plan("croises", n.slice(0, 10).trimEnd(), { size: "s", text2: partner(n.slice(0, 10).trimEnd()) }) },
  { id: "chaine", at: [-10, 0, -46], tight: [6, 0, -62], turn: 0, look: { base: "#2563eb", letters: "#f2f2ee" }, input: (n) => plan("chaine", n, { shape: "coeur" }) },
];

const POT = 0, LANTERN = 1, CROSSED = 2, CHAIN = 3; // rangs dans CAST
const ORDER = [POT, CROSSED, CHAIN, LANTERN]; // le prénom passe d'un objet à l'autre dans cet ordre
const ROW = 95; // longueur de la rangée de prénoms croisés pour « Léa », le prénom de l'image fixe
// D'où vient la lumière : du plafond le jour, du photophore la nuit.
const SUN = new THREE.Vector3(-0.5, 1.2, 0.72), CANDLE = new THREE.Vector3(1, 0.52, 0.42);

export class FamilyPlayer implements Player {
  readonly stage: Stage;
  aspect = 2;
  private cast: Member[];
  private stand = new THREE.Group();
  private rod: THREE.Mesh;
  private arch = new THREE.Group();
  private high = 150; // hauteur du crochet, réglée sur la longueur de la chaîne
  private row = ROW; // longueur de la rangée de prénoms croisés
  private wait: ((() => void) | null)[] = CAST.map(() => null); // sortis de l'atelier, pas encore posés
  private gap = 0;
  private since = -1; // secondes depuis l'apparition à l'écran
  private t = 0; // horloge du mouvement : elle attend la fin du fondu avec l'image fixe
  private look = new THREE.Vector2();
  private eye = new THREE.Vector2();
  private ray = new THREE.Raycaster();
  private rain = new Rain();
  private night = false; // le site est en mode nuit
  private dusk = 0; // 0 : plein jour, 1 : pièce sombre
  private warm = false; // la bougie a pris le relais
  private glow: Glow | null = null;
  private asked: { face: Face; name: string } | null = null; // dernier prénom demandé
  private lampName = ""; // celui que porte le photophore
  ready = false; // les quatre objets sont construits : l'image fixe peut s'effacer
  onHover?: (id: string | null, x: number, y: number) => void;

  constructor(env: THREE.Texture) {
    this.stage = new Stage(env);
    this.stage.key.shadow.mapSize.set(2048, 2048);
    this.cast = CAST.map((c) => {
      const item = new Item({ props: true, rest: true });
      item.group.visible = false;
      this.stage.scene.add(item.group);
      return { id: c.id, item, at: c.at, tight: c.tight, turn: c.turn, lift: 0, liftV: 0, hot: false };
    });
    // Petite potence de laiton pour la chaîne : un pied, une tige qui s'allonge, une crosse.
    const brass = new THREE.MeshStandardMaterial({ color: "#c9a35c", roughness: 0.28, metalness: 1 });
    const mesh = (g: THREE.BufferGeometry, to: THREE.Group) => {
      const m = new THREE.Mesh(g, brass);
      m.castShadow = m.receiveShadow = true;
      to.add(m);
      return m;
    };
    const bow = new THREE.CatmullRomCurve3([[30, -14, -8], [30, -2, -8], [26, 11, -7], [14, 17, -4], [3, 12, -1], [0, 3, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
    mesh(new THREE.TubeGeometry(bow, 60, 1.6, 14), this.arch);
    this.rod = mesh(new THREE.CylinderGeometry(1.6, 1.6, 1, 14).translate(0, 0.5, 0), this.stand);
    this.rod.position.set(30, 3, -8);
    mesh(lathe([[0, 0], [21, 0], [22, 1], [22, 3.2], [20.8, 4.6], [0, 4.6]], 72).translate(30, 0, -8), this.stand);
    this.stand.add(this.arch);
    this.stage.scene.add(this.stand, this.rain.group);
  }

  begin() {
    this.since = 0;
  }

  // Les petits objets d'un grand jour tombent sur la table, là où il y a de la place.
  shower(kind: Confetti, tints: string[]) {
    const wide = this.aspect > 1.4, spots = this.cast.map((m) => (wide ? m.at : m.tight));
    const reach = wide ? { x: 270, z0: -70, z1: 150 } : { x: 120, z0: -90, z1: 170 };
    this.rain.start(kind, tints, wide ? 78 : 44, reach, (x, z) => spots.every(([a, , b], i) => Math.hypot(x - a, z - b) > (i === CROSSED ? this.row / 2 + 12 : i === CHAIN ? 40 : 58)));
  }

  set(face: Face, name: string) {
    this.asked = { face, name };
    // Le prénom du photophore ne se lit qu'allumé : inutile de le refaire en plein jour.
    for (const i of ORDER) if (i !== LANTERN || this.night || !this.cast[i].item.built) this.make(i, face, name);
    this.gap = 0;
  }

  private make(i: number, face: Face, name: string) {
    const m = this.cast[i], c = CAST[i], input = c.input(name);
    if (i === LANTERN) this.lampName = name;
    const done = (built: Built) => {
      this.wait[i] = () => {
        m.item.show(built, face, input, { ...c.look, iris: /^yris$/i.test(name) });
        m.item.group.visible = true;
        if (i === LANTERN) this.shade(!this.warm);
      };
    };
    forge({ who: m, face, input, done, near: () => this.stage.seen });
  }

  // Jour ou nuit, comme le reste du site. La nuit, la pièce s'assombrit, puis la bougie s'allume.
  lights(night: boolean) {
    this.night = night;
    if (this.since < 0) this.dusk = night ? 1 : 0; // pas encore à l'écran : pas de fondu
    if (night && this.asked && this.asked.name !== this.lampName) this.make(LANTERN, this.asked.face, this.asked.name);
  }
  // Un photophore allumé ne fait pas d'ombre : c'est lui qui éclaire.
  private shade(on: boolean) {
    this.cast[LANTERN].item.group.traverse((o) => (o.castShadow = on));
  }

  point(nx: number, ny: number, speed?: { x: number; y: number }) {
    this.look.set(nx, ny);
    const cam = this.stage.camera, chain = this.cast[CHAIN];
    this.ray.setFromCamera(this.look, cam);
    if (speed) {
      const p = this.ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), chain.item.group.position), new THREE.Vector3());
      if (p) chain.item.brush(chain.item.group.worldToLocal(p), speed.x, speed.y);
    }
    let best: Member | null = null, d = Infinity;
    const box = new THREE.Box3(), hit = new THREE.Vector3();
    for (const m of this.cast) {
      if (!m.item.built) continue;
      box.copy(m.item.box).applyMatrix4(m.item.group.matrixWorld);
      if (m.id === "chaine") box.expandByScalar(9);
      if (!this.ray.ray.intersectBox(box, hit)) continue;
      const e = hit.distanceTo(cam.position);
      if (e < d) [best, d] = [m, e];
    }
    for (const m of this.cast) m.hot = m === best;
    if (best) {
      const top = box.copy(best.item.box).applyMatrix4(best.item.group.matrixWorld).getCenter(hit).setY(box.max.y + 8).project(cam);
      this.onHover?.(best.id, (top.x + 1) / 2, (1 - top.y) / 2);
    } else this.onHover?.(null, 0, 0);
    return best?.id ?? null;
  }
  leave() {
    this.look.set(0, 0);
    for (const m of this.cast) m.hot = false;
    this.onHover?.(null, 0, 0);
  }

  tick(dt: number, now: number) {
    const { stage } = this;
    const waiting = this.since <= FADE;
    if (this.since >= 0) this.since += dt;
    const live = this.since > FADE;
    if (live && waiting) this.cast[CHAIN].item.nudge();
    if (live) this.t += dt;
    // Un objet à la fois : le prénom se propage de l'un à l'autre.
    const turn = (this.gap -= dt) <= 0 ? ORDER.find((i) => this.wait[i]) : undefined;
    if (turn !== undefined) {
      this.wait[turn]!();
      this.wait[turn] = null;
      this.gap = 0.045;
      this.ready ||= this.cast.every((m) => m.item.built);
    }
    const wide = Math.min(1, Math.max(0, (this.aspect - 1.05) / 0.75));
    // Un long prénom s'avance et rétrécit un peu : en tournant, la rangée ne touche ni le pot ni le photophore.
    const cap = 165 * wide + 140 * (1 - wide), length = this.cast[CROSSED].item.built?.w ?? ROW, want = Math.min(length, cap);
    this.row = this.ready ? this.row + (want - this.row) * (1 - Math.exp(-dt * 7)) : want;
    const out = Math.min(1, Math.max(0, (this.row - ROW) / (cap - ROW)));
    this.cast[CROSSED].item.group.scale.setScalar(Math.min(1, this.row / length));
    const at = this.cast.map((m, i) => m.at.map((v, k) => v * wide + m.tight[k] * (1 - wide) + (i === CROSSED ? out * [2, 0, 10 * wide + 18 * (1 - wide)][k] : 0)));
    const hook = 168 * wide + 190 * (1 - wide); // hauteur habituelle du crochet
    let moved = Math.abs(want - this.row) > 0.05;
    this.cast.forEach((m, i) => {
      const g = m.item.group, p = at[i];
      if (g.visible) {
        // Survol : l'objet se soulève un peu.
        const goal = m.hot && i !== CHAIN ? 0.07 : 0;
        m.liftV += ((goal - m.lift) * 150 - m.liftV * 17) * dt;
        m.lift += m.liftV * dt;
        if (Math.abs(m.liftV) > 0.0008) moved = true;
      }
      const y = i === CHAIN ? g.position.y : Math.max(0, m.lift) * 120;
      if (g.position.x !== p[0] || g.position.y !== y || g.position.z !== p[2]) moved = true;
      g.position.set(p[0], y, p[2]);
      let turn = m.turn;
      if (i === CROSSED) {
        // Prénoms croisés : un quart de tour toutes les cinq secondes, du prénom aux cœurs.
        const s = (this.t % 11) / 11, k = THREE.MathUtils.smootherstep(s, 0.42, 0.56) - THREE.MathUtils.smootherstep(s, 0.86, 1);
        turn = Math.PI / 4 - (k * Math.PI) / 2;
      }
      if (Math.abs(g.rotation.y - turn) > 1e-5) moved = true;
      g.rotation.y = turn;
      if (i === CHAIN) {
        // Au-delà de huit lettres, la chaîne rétrécit un peu : le crochet reste dans l'image.
        const h = m.item.built?.h ?? 100, k = Math.min(1, 158 / h), goal = Math.max(h * k + 34, hook), e = this.ready ? 1 - Math.exp(-dt * 7) : 1;
        if (Math.abs(goal - this.high) > 0.05 || Math.abs(k - g.scale.x) > 5e-4) moved = true;
        this.high += (goal - this.high) * e;
        g.scale.setScalar(g.scale.x + (k - g.scale.x) * e);
        g.position.y = this.high;
        this.stand.position.set(p[0], 0, p[2]);
        this.arch.position.y = this.high;
        this.rod.scale.y = this.high - 14 - 3;
      }
      if (m.item.tick(live ? dt : 0, now, true) || m.item.moved) moved = true;
      m.item.moved = false;
    });
    if (this.rain.tick(dt)) moved = true;
    if (moved) stage.shadowsDirty = true;
    this.light(dt, live);

    // Le cadre tient compte des objets à leur place finale, pas pendant leur arrivée.
    const pts: THREE.Vector3[] = [];
    const add = (x: number, z: number, r: number, h: number) => pts.push(...corners(new THREE.Box3(new THREE.Vector3(x - r, 0, z - r), new THREE.Vector3(x + r, h, z + r)), false));
    add(at[POT][0], at[POT][2], 40, 150);
    add(at[LANTERN][0], at[LANTERN][2], 40, 100);
    add(at[CROSSED][0], at[CROSSED][2], 34 + Math.max(0, this.row - ROW) * 0.354, 30);
    add(at[CHAIN][0] + 10, at[CHAIN][2], 32, Math.max(hook, this.high) + 17);
    this.eye.lerp(this.look, 1 - Math.exp(-dt * 3));
    const az = this.eye.x * 0.13 + Math.sin(this.t * 0.31) * 0.025, el = 0.2 - this.eye.y * 0.05;
    const cam = stage.camera;
    cam.fov = 17;
    const f = fit(cam, pts, 0, 0.2, this.aspect, 0.93), ce = Math.cos(el), se = Math.sin(el), sa = Math.sin(az), ca = Math.cos(az);
    const { cx, cy, cz } = f;
    cam.position.set(cx * ca - cy * sa * se + cz * sa * ce, cy * ce + cz * se, -cx * sa - cy * ca * se + cz * ca * ce);
    cam.rotation.set(-el, az, 0, "YXZ");
    cam.near = cz * 0.3;
    cam.far = cz * 5;
    cam.updateProjectionMatrix();
    this.glow?.update(cam, this.cast[LANTERN].item.u.uNight.value);
    return true;
  }
  private framed = false;

  // Une seule lumière à ombre : celle du plafond s'éteint, puis elle repart du photophore, en plus chaud.
  private light(dt: number, live: boolean) {
    const { stage } = this, lamp = this.cast[LANTERN].item;
    this.dusk += ((this.night ? 1 : 0) - this.dusk) * (1 - Math.exp(-dt * 5));
    const warm = this.night && this.dusk > 0.9, n = lamp.u.uNight.value;
    lamp.night = warm && live ? 1 : 0;
    if (!this.framed || warm !== this.warm) {
      this.framed = true;
      this.warm = warm;
      this.shade(!warm);
      stage.light(new THREE.Vector3(0, 70, 0), 235, true, warm ? CANDLE : SUN);
      stage.key.color.set(warm ? "#ffa95c" : "#fffaf2");
      // Les ombres de la bougie se posent sur la lumière de la table, celles du jour directement sur la page.
      stage.floor.renderOrder = warm ? -0.4 : -2;
      stage.floor.material.color.set(warm ? "#060504" : "#10201a");
    }
    if (warm && !this.glow) {
      this.glow = new Glow(lamp.u);
      stage.scene.add(this.glow.group);
    }
    this.glow?.group.position.copy(lamp.group.position).setY(0);
    stage.scene.environmentIntensity = 0.92 * (1 - 0.62 * this.dusk);
    lamp.veil(0.8 * n);
    stage.key.intensity = warm ? 2.3 * n * lamp.u.uFlame.value.w : 2.1 * (1 - this.dusk);
    stage.floor.material.opacity = warm ? 0.55 * n : 0.17 * (1 - this.dusk);
  }

  dispose() {
    this.cast.forEach((m) => {
      forget(m);
      m.item.dispose();
    });
    this.rain.clear();
    this.glow?.dispose();
    this.stand.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }
}
