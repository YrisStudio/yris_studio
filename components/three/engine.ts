// Moteur de rendu partagé : un seul contexte WebGL pour toute la page, recopié dans le canvas de chaque vue.
// Une vue ne dessine que si elle est à l'écran et que quelque chose a bougé.
import * as THREE from "three";

type Shared = { renderer: THREE.WebGLRenderer; env: THREE.Texture; ratio: number; slow: number };
let shared: Shared | null | undefined;

// Studio photo : grande boîte à lumière au plafond, deux panneaux de côté, un contre-jour et des zones sombres
// pour dessiner le bord des objets blancs sur fond blanc.
function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  // Un seul petit programme pour les panneaux (couleur unie) et pour les murs (dégradé) : préparation plus courte.
  const paint = (r: number, g: number, b: number, wall: number) =>
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uFlat: { value: new THREE.Vector4(r, g, b, wall) } },
      vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader:
        "uniform vec4 uFlat; varying vec3 p; void main(){ float h = p.y; vec3 c = mix(vec3(.30), vec3(.62), smoothstep(-.1, .9, h)); c = mix(vec3(.66), c, smoothstep(-.75, -.05, h)); gl_FragColor = vec4(mix(uFlat.rgb, c, uFlat.a), 1.); }",
    });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, v: number, tint = 0xffffff) => {
    const c = new THREE.Color(tint).multiplyScalar(v), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paint(c.r, c.g, c.b, 0));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), paint(0, 0, 0, 1)));
  box(11, 7, 0.1, -1, 12, 3, 7.5);
  box(3, 9, 0.1, -12, 4, 4, 5.2, 0xfff6ea);
  box(2.2, 8, 0.1, 12, 3.4, 2, 2.8, 0xeef4ff);
  box(8, 1.6, 0.1, 2, 6.5, -12, 4.6);
  box(3, 9, 0.1, 9, 1.5, -9, 0.04);
  box(3, 9, 0.1, -9, 1, -9.5, 0.04);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(room).texture;
  pm.dispose();
  room.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return env;
}

export function engine(): Shared | null {
  if (shared !== undefined) return shared;
  try {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(1);
    renderer.setSize(64, 64, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0, 0);
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      if (shared) shared.env = studio(renderer);
      views.forEach((v) => {
        v.stage.scene.environment = shared!.env;
        v.touch();
      });
    });
    shared = { renderer, env: studio(renderer), ratio: 2, slow: 0 };
  } catch {
    shared = null; // pas de 3D sur cet appareil : l'image fixe reste en place
  }
  return shared;
}

/* ---------- Ombre de contact : l'objet vu de dessous, flouté ---------- */

const QUAD = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

class Contact {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private a = new THREE.WebGLRenderTarget(320, 320);
  private b = new THREE.WebGLRenderTarget(320, 320);
  private cam = new THREE.OrthographicCamera();
  private depth = new THREE.ShaderMaterial({
    uniforms: { reach: { value: 30 } },
    side: THREE.DoubleSide,
    vertexShader: `varying float d;
void main() {
  vec4 q = vec4(position, 1.);
#ifdef USE_INSTANCING
  q = instanceMatrix * q;
#endif
  vec4 p = modelViewMatrix * q;
  d = -p.z;
  gl_Position = projectionMatrix * p;
}`,
    fragmentShader: "uniform float reach; varying float d; void main(){ float k = 1. - clamp(d / reach, 0., 1.); gl_FragColor = vec4(0., 0., 0., k * k); }",
  });
  private blur = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, dir: { value: new THREE.Vector2() } },
    vertexShader: QUAD,
    fragmentShader:
      "uniform sampler2D map; uniform vec2 dir; varying vec2 vUv; void main(){ float s = 0., w = 0.; for (int i = -8; i <= 8; i++) { float k = exp(-float(i * i) / 26.); s += texture2D(map, vUv + dir * float(i)).a * k; w += k; } gl_FragColor = vec4(0., 0., 0., s / w); }",
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blur);
  private flat = new THREE.Scene();

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.a.texture, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.6 }));
    this.mesh.rotation.x = Math.PI / 2;
    this.mesh.material.side = THREE.DoubleSide;
    this.mesh.renderOrder = -1;
    this.quad.frustumCulled = false;
    this.flat.add(this.quad);
  }

  // size : côté du carré couvert ; reach : hauteur au-delà de laquelle un objet ne touche plus la table.
  update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, size: number, reach: number, soft: number, at: THREE.Vector3) {
    const { cam } = this;
    cam.left = cam.bottom = -size / 2;
    cam.right = cam.top = size / 2;
    cam.near = 0;
    cam.far = reach;
    cam.position.copy(at).y -= 0.05;
    cam.rotation.set(Math.PI / 2, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    this.mesh.position.copy(at).y += 0.02;
    this.mesh.scale.set(size, size, 1);
    this.depth.uniforms.reach.value = reach;
    const hide: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.visible && (o === this.mesh || o.userData.noContact)) {
        o.visible = false;
        hide.push(o);
      }
    });
    const env = scene.environment, tone = renderer.toneMapping;
    scene.environment = null;
    renderer.toneMapping = THREE.NoToneMapping;
    scene.overrideMaterial = this.depth;
    renderer.setRenderTarget(this.a);
    renderer.clear();
    renderer.render(scene, cam);
    scene.overrideMaterial = null;
    scene.environment = env;
    for (const k of [1, 0.45]) {
      const step = (soft * k) / size / 8;
      this.blur.uniforms.map.value = this.a.texture;
      this.blur.uniforms.dir.value.set(step, 0);
      renderer.setRenderTarget(this.b);
      renderer.render(this.flat, cam);
      this.blur.uniforms.map.value = this.b.texture;
      this.blur.uniforms.dir.value.set(0, step);
      renderer.setRenderTarget(this.a);
      renderer.render(this.flat, cam);
    }
    renderer.setRenderTarget(null);
    renderer.toneMapping = tone;
    hide.forEach((o) => (o.visible = true));
  }

  dispose() {
    this.a.dispose();
    this.b.dispose();
    this.depth.dispose();
    this.blur.dispose();
    this.quad.geometry.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/* ---------- Ombre portée sur la table : nette au pied de l'objet, de plus en plus douce en s'éloignant ---------- */

const softFloor = (u: { uFoot: { value: THREE.Vector4 }; uSoft: { value: THREE.Vector2 } }) => {
  const m = new THREE.ShadowMaterial({ color: 0x10201a, opacity: 0.17, transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vFloor;\nvoid main() {\nvFloor = (modelMatrix * vec4(position, 1.)).xz;");
    s.fragmentShader = s.fragmentShader
      .replace(
        "void main() {",
        `varying vec2 vFloor;
uniform vec4 uFoot; // pied de l'objet, puis direction de l'ombre
uniform vec2 uSoft; // flou de départ et sa croissance, en fraction de la carte d'ombre par millimètre
float softMask() {
#if NUM_DIR_LIGHT_SHADOWS > 0
  vec3 c = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
  if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  c.z += directionalLightShadows[0].shadowBias;
  float r = uSoft.x + max(dot(vFloor - uFoot.xy, uFoot.zw), 0.) * uSoft.y;
  float phi = interleavedGradientNoise(gl_FragCoord.xy) * 6.2831853, sum = 0.;
  for (int i = 0; i < 20; i++) sum += texture(directionalShadowMap[0], vec3(c.xy + vogelDiskSample(i, 20, phi) * r, c.z));
  return sum / 20.;
#else
  return 1.;
#endif
}
void main() {`,
      )
      .replace("getShadowMask()", "softMask()");
  };
  return m;
};

/* ---------- Plateau : caméra, lumières, sol ---------- */

export class Stage {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(24, 1, 10, 6000);
  key = new THREE.DirectionalLight(0xfffaf2, 2.1);
  private soft = { uFoot: { value: new THREE.Vector4() }, uSoft: { value: new THREE.Vector2() } };
  floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), softFloor(this.soft));
  contact: Contact | null = null;
  shadowsDirty = true;
  seen = true; // à l'écran : l'atelier sert d'abord ces scènes-là
  private spec = { size: 200, reach: 30, soft: 8 };

  constructor(env: THREE.Texture) {
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.92;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.radius = 3;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.35;
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.floor.renderOrder = -2;
    this.floor.userData.noContact = true;
    this.scene.add(this.key, this.key.target, this.floor);
  }

  // Règle la lumière et l'ombre pour un sujet de rayon `r` centré en `c`. Sans table, l'ombre tombe sur un mur.
  light(c: THREE.Vector3, r: number, table: boolean, from = new THREE.Vector3(-0.62, 1.25, 0.8)) {
    this.key.position.copy(from).normalize().multiplyScalar(r * 4).add(c);
    this.key.target.position.copy(c);
    const s = this.key.shadow.camera;
    s.left = s.bottom = -r * 1.35;
    s.right = s.top = r * 1.35;
    s.near = r * 1.5;
    s.far = r * 7;
    s.updateProjectionMatrix();
    this.floor.scale.set(r * 14, r * 14, 1);
    const flat = new THREE.Vector2(-from.x, -from.z).normalize(), span = r * 2.7;
    // L'ombre part du bord éclairé de l'objet : le flou grandit avec la hauteur de ce qui la projette.
    this.soft.uFoot.value.set(c.x - flat.x * r * 0.25, c.z - flat.y * r * 0.25, flat.x, flat.y);
    this.soft.uSoft.value.set(table ? 0.9 / span : 3.4 / span, table ? 0.1 / span : 0);
    if (table) {
      this.contact ??= new Contact();
      this.scene.add(this.contact.mesh);
      this.spec = { size: span, reach: Math.max(r * 0.32, 5), soft: Math.max(r * 0.11, 2.4) };
    }
    this.shadowsDirty = true;
  }

  draw(sh: Shared, w: number, h: number) {
    const { renderer } = sh, c = renderer.domElement;
    if (c.width < w || c.height < h) renderer.setSize(Math.max(c.width, w), Math.max(c.height, h), false);
    if (this.shadowsDirty) {
      this.shadowsDirty = false;
      renderer.shadowMap.needsUpdate = true;
      if (this.contact?.mesh.visible) this.contact.update(renderer, this.scene, this.spec.size, this.spec.reach, this.spec.soft, this.key.target.position.clone().setY(this.floor.position.y));
    }
    if (this.camera.aspect !== w / h) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setScissorTest(false);
  }

  dispose() {
    this.contact?.dispose();
    this.key.shadow.map?.dispose();
    this.key.dispose();
    this.floor.geometry.dispose();
    this.floor.material.dispose();
  }
}

/* ---------- Vues et boucle ---------- */

export interface Player {
  stage: Stage;
  ready?: boolean; // false : scène encore en construction, on ne la dessine pas
  // Avance la scène ; renvoie true tant qu'il reste du mouvement.
  tick(dt: number, now: number): boolean;
}

export class View {
  visible = false;
  dirty = true;
  w = 0;
  h = 0;
  private last = 0;
  private warm: "" | "busy" | "done" = "";
  private ctx: CanvasRenderingContext2D;
  onDraw?: () => void;
  constructor(readonly canvas: HTMLCanvasElement, readonly player: Player) {
    this.ctx = canvas.getContext("2d")!;
    views.add(this);
  }
  get stage() {
    return this.player.stage;
  }
  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.touch();
  }
  show(on: boolean) {
    if (this.visible === on) return;
    this.visible = this.stage.seen = on;
    this.last = 0;
    if (on) this.touch();
  }
  touch() {
    this.dirty = true;
    kick();
  }
  // Les programmes de la carte graphique se préparent en arrière-plan : la page ne se fige pas avant la première image.
  private async prepare({ renderer }: Shared) {
    this.warm = "busy";
    const { scene, camera } = this.stage;
    await Promise.race([renderer.compileAsync(scene, camera), new Promise((ok) => setTimeout(ok, 3000))]).catch(() => {});
    this.warm = "done";
    this.touch();
  }
  step(now: number, sh: Shared) {
    if (!this.w || !this.h) return false;
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.05) : 1 / 60;
    this.last = now;
    const moving = this.player.tick(dt, now / 1000);
    if (this.player.ready === false) return true;
    if (this.warm !== "done") {
      if (!this.warm) this.prepare(sh);
      this.last = 0;
      return false;
    }
    if (!moving && !this.dirty) {
      this.last = 0;
      return false;
    }
    this.dirty = false;
    const k = Math.min(window.devicePixelRatio || 1, sh.ratio);
    const w = Math.round(this.w * k), h = Math.round(this.h * k);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.stage.draw(sh, w, h);
    const src = sh.renderer.domElement;
    this.ctx.globalCompositeOperation = "copy";
    this.ctx.drawImage(src, 0, src.height - h, w, h, 0, 0, w, h);
    this.onDraw?.();
    return moving;
  }
  dispose() {
    views.delete(this);
    this.stage.dispose();
  }
}

const views = new Set<View>();
let raf = 0, before = 0;

function kick() {
  if (!raf) raf = requestAnimationFrame(loop);
}
function loop(now: number) {
  raf = 0;
  const sh = engine();
  if (!sh) return;
  // Appareil à la peine : on baisse la finesse par paliers, jamais la fluidité.
  const gap = now - before;
  before = now;
  if (gap < 200) {
    sh.slow = gap > 26 ? sh.slow + 1 : Math.max(0, sh.slow - 0.34);
    if (sh.slow > 24 && sh.ratio > 1) {
      sh.ratio = Math.max(1, sh.ratio - 0.4);
      sh.slow = 0;
    }
  }
  let more = false;
  for (const v of views) if (v.visible && v.step(now, sh)) more = true;
  if (more) kick();
}
