"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, RotateCcw } from "lucide-react";

export type Model = "porte-cles" | "plaque";
type Props = { text: string; model: Model; baseColor: string; textColor: string; onSize?: (mm: { w: number; h: number }) => void };
type Build = (p: Props) => void;

// Aperçu 3D du prénom, recalculé à chaque lettre tapée. three.js n'est chargé que sur cette page.
// Les mesures sont en millimètres, comme la pièce imprimée.
export default function NamePreview(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const build = useRef<Build | null>(null);
  const reset = useRef<() => void>(() => {});
  const latest = useRef(props);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const { text, model, baseColor, textColor } = props;
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    build.current?.(latest.current);
  }, [text, model, baseColor, textColor]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
        const { FontLoader } = await import("three/addons/loaders/FontLoader.js");
        const { TextGeometry } = await import("three/addons/geometries/TextGeometry.js");
        const res = await fetch("/fonts/geist-bold.typeface.json");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const font = new FontLoader().parse(await res.json());
        if (disposed) return;

        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xffffff, 0x3f3f46, 2.4));
        const sun = new THREE.DirectionalLight(0xffffff, 2.2);
        sun.position.set(40, 80, 90);
        scene.add(sun);
        const rim = new THREE.DirectionalLight(0x86efac, 0.8);
        rim.position.set(-80, 30, -60);
        scene.add(rim);

        const camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        el.appendChild(renderer.domElement);
        renderer.domElement.style.touchAction = "none";
        renderer.domElement.setAttribute("role", "img");

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.enablePan = false;
        controls.minDistance = 40;
        controls.maxDistance = 600;

        const group = new THREE.Group();
        scene.add(group);
        const baseMat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.02 });
        const textMat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.02 });
        let span = 60;

        // Rectangle à coins arrondis, centré sur l'origine.
        const rounded = (w: number, h: number, r: number) => {
          const s = new THREE.Shape();
          const x = -w / 2, y = -h / 2;
          s.moveTo(x + r, y);
          s.lineTo(x + w - r, y);
          s.quadraticCurveTo(x + w, y, x + w, y + r);
          s.lineTo(x + w, y + h - r);
          s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
          s.lineTo(x + r, y + h);
          s.quadraticCurveTo(x, y + h, x, y + h - r);
          s.lineTo(x, y + r);
          s.quadraticCurveTo(x, y, x + r, y);
          return s;
        };

        let touched = false;
        // Recul de la caméra pour que toute la pièce tienne dans le cadre, quelle que soit la longueur du prénom.
        const frame = () => {
          const { model } = latest.current;
          const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          const fit = (Math.max(span, 40) / 2 / half / Math.min(camera.aspect, 1)) * 1.3;
          const dir = model === "plaque" ? new THREE.Vector3(0.22, 0.38, 1) : new THREE.Vector3(0.18, 0.14, 1);
          camera.position.copy(dir.normalize().multiplyScalar(fit));
          if (model === "plaque") camera.position.y += 8;
          controls.target.set(0, model === "plaque" ? 8 : 0, 0);
          controls.update();
        };
        reset.current = frame;

        let lastModel: Model | null = null;
        build.current = ({ text, model, baseColor, textColor, onSize }) => {
          for (const child of [...group.children]) {
            group.remove(child);
            (child as InstanceType<typeof THREE.Mesh>).geometry?.dispose();
          }
          baseMat.color.set(baseColor);
          textMat.color.set(textColor);

          const label = text.trim() || "Prénom";
          const size = 14;
          const geo = new TextGeometry(label, { font, size, depth: model === "plaque" ? 5 : 2.4, curveSegments: 8 });
          geo.computeBoundingBox();
          const bb = geo.boundingBox!;
          const tw = bb.max.x - bb.min.x;
          const th = bb.max.y - bb.min.y;
          geo.translate(-bb.min.x - tw / 2, -bb.min.y - th / 2, 0);

          let w: number, h: number;
          if (model === "porte-cles") {
            // Plaquette de 3 mm, lettres en relief dessus, trou pour l'anneau à gauche.
            const ring = 11;
            w = tw + 12 + ring;
            h = th + 12;
            const plate = rounded(w, h, Math.min(6, h / 2));
            const hole = new THREE.Path();
            hole.absarc(-w / 2 + 6.5, 0, 2.6, 0, Math.PI * 2, true);
            plate.holes.push(hole);
            const base = new THREE.Mesh(new THREE.ExtrudeGeometry(plate, { depth: 3, bevelEnabled: false, curveSegments: 16 }), baseMat);
            const letters = new THREE.Mesh(geo, textMat);
            letters.position.set(ring / 2, 0, 3);
            base.position.z = 0;
            group.add(base, letters);
            group.position.set(0, 0, -2.7);
          } else {
            // Lettres debout sur un socle, à poser sur un bureau ou une étagère.
            w = tw + 10;
            h = th + 4;
            const socle = rounded(w, 18, 4);
            const baseGeo = new THREE.ExtrudeGeometry(socle, { depth: 4, bevelEnabled: false, curveSegments: 12 });
            baseGeo.rotateX(-Math.PI / 2);
            const base = new THREE.Mesh(baseGeo, baseMat);
            const letters = new THREE.Mesh(geo, textMat);
            letters.position.set(0, 4 + th / 2, -2.5);
            group.add(base, letters);
            group.position.set(0, 0, 0);
          }
          for (const child of group.children) {
            const mesh = child as InstanceType<typeof THREE.Mesh>;
            mesh.geometry.computeVertexNormals();
          }
          span = Math.max(w, h);
          onSize?.({ w: Math.round(w), h: Math.round(model === "plaque" ? h + 4 : h) });
          if (model !== lastModel || !touched) {
            lastModel = model;
            frame();
          }
          renderer.domElement.setAttribute("aria-label", `Aperçu 3D : ${model === "plaque" ? "plaque de bureau" : "porte-clés"} « ${label} »`);
        };
        build.current(latest.current);

        const resize = () => {
          const { clientWidth: w, clientHeight: h } = el;
          renderer.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          if (!touched) frame();
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(el);

        // Léger balancement tant qu'on ne touche pas au modèle.
        const stop = () => (touched = true);
        controls.addEventListener("start", stop);
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let raf = 0;
        const loop = (t: number) => {
          if (!touched && !reduce) group.rotation.y = Math.sin(t / 1600) * 0.32;
          controls.update();
          renderer.render(scene, camera);
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        reset.current = () => {
          touched = false;
          frame();
        };
        setState("ready");

        cleanup = () => {
          cancelAnimationFrame(raf);
          ro.disconnect();
          controls.dispose();
          for (const child of group.children) (child as InstanceType<typeof THREE.Mesh>).geometry?.dispose();
          baseMat.dispose();
          textMat.dispose();
          renderer.dispose();
          renderer.domElement.remove();
          build.current = null;
        };
      } catch {
        if (!disposed) setState("error");
      }
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <div ref={box} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      {state === "loading" && (
        <div className="absolute inset-0 grid place-items-center text-muted">
          <LoaderCircle size={22} className="animate-spin" aria-label="Chargement de l'aperçu 3D" />
        </div>
      )}
      {state === "error" && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-muted">
          L&apos;aperçu 3D ne s&apos;affiche pas sur cet appareil. Vous pouvez quand même envoyer votre demande.
        </p>
      )}
      {state === "ready" && (
        <button
          type="button"
          onClick={() => reset.current()}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-md border border-line bg-panel-2/80 px-2.5 py-1.5 font-mono text-[11px] text-muted backdrop-blur hover:text-fg"
        >
          <RotateCcw size={12} aria-hidden /> Recentrer
        </button>
      )}
    </div>
  );
}
