"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, RotateCcw } from "lucide-react";

import type { ModelInput } from "./models";

type Props = { input: ModelInput; label: string; baseColor: string; textColor: string; onSize?: (mm: { w: number; h: number }) => void };
type Build = (p: Props) => void;

// Aperçu 3D de l'objet, recalculé à chaque lettre tapée. three.js n'est chargé qu'avec ce composant.
// Les formes sont dans models.ts, en millimètres, comme la pièce imprimée.
export default function NamePreview(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const build = useRef<Build | null>(null);
  const reset = useRef<() => void>(() => {});
  const latest = useRef(props);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const { input, baseColor, textColor } = props;
  const inputKey = JSON.stringify(input);
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    build.current?.(latest.current);
  }, [inputKey, baseColor, textColor]);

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
        const { buildModel } = await import("./models");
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
        const size = new THREE.Vector3(60, 30, 10);
        let upright = false;

        let touched = false;
        // Recul de la caméra pour que toute la pièce tienne dans le cadre, quelle que soit la longueur du prénom.
        const frame = () => {
          const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          const need = Math.max(size.y, 26, Math.max(size.x, 36) / camera.aspect);
          const dist = (need / 2 / half) * 1.32 + size.z / 2;
          const dir = upright ? new THREE.Vector3(0.2, 0.26, 1) : new THREE.Vector3(0.18, 0.14, 1);
          camera.position.copy(dir.normalize().multiplyScalar(dist));
          controls.target.set(0, 0, 0);
          controls.update();
        };
        reset.current = frame;

        const clear = () => {
          for (const child of [...group.children]) {
            group.remove(child);
            (child as InstanceType<typeof THREE.Mesh>).geometry.dispose();
          }
        };
        let lastKind = "";
        build.current = ({ input, label, baseColor, textColor, onSize }) => {
          clear();
          baseMat.color.set(baseColor);
          textMat.color.set(textColor);
          const built = buildModel(font, input);
          for (const p of built.parts) {
            p.geo.computeVertexNormals();
            group.add(new THREE.Mesh(p.geo, p.color === "base" ? baseMat : textMat));
          }
          // Objet centré sur l'origine, autour de laquelle tourne la caméra.
          group.position.set(0, 0, 0);
          group.rotation.set(0, 0, 0);
          const bounds = new THREE.Box3().setFromObject(group);
          bounds.getSize(size);
          const c = bounds.getCenter(new THREE.Vector3());
          for (const child of group.children) (child as InstanceType<typeof THREE.Mesh>).geometry.translate(-c.x, -c.y, -c.z);
          upright = built.upright;
          onSize?.({ w: Math.round(built.w), h: Math.round(built.h) });
          const kind = `${input.model}/${input.shape}/${input.size}`;
          if (kind !== lastKind || !touched) {
            lastKind = kind;
            frame();
          }
          renderer.domElement.setAttribute("aria-label", label);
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
        // Rien n'est dessiné quand l'aperçu est hors de l'écran (il est aussi sur la page d'accueil).
        let visible = true;
        const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
        io.observe(el);
        let raf = 0;
        const loop = (t: number) => {
          raf = requestAnimationFrame(loop);
          if (!visible) return;
          if (!touched && !reduce) group.rotation.y = Math.sin(t / 1600) * 0.32;
          controls.update();
          renderer.render(scene, camera);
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
          io.disconnect();
          controls.dispose();
          clear();
          baseMat.dispose();
          textMat.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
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
          L&apos;aperçu 3D ne s&apos;affiche pas sur cet appareil. Vous pouvez quand même commander.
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
