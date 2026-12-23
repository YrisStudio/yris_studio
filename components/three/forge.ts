// Commandes passées à l'atelier (forge.worker.ts) : une à la fois, ce qui est à l'écran d'abord, et pour chaque
// objet seule la dernière demande compte. Sans Web Worker, le calcul se fait ici.
import * as THREE from "three";
import type { Face } from "./font";
import type { Crate, Order, Parcel } from "./forge.worker";
import { buildModel, type Built, type ModelInput } from "./models";

export type Job = {
  who: object; // l'objet à refaire
  face: Face;
  input: ModelInput;
  done: (b: Built) => void;
  near?: () => boolean; // à l'écran ?
};

let worker: Worker | null | undefined; // undefined : pas encore ouvert, null : indisponible
let queue: Job[] = [];
let current: Job | null = null;
let told: Face | null = null; // la police n'est envoyée qu'une fois
let count = 0;

function open() {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("./forge.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Parcel>) => {
      if (data.id !== count || !current) return;
      if (data.parts) finish({ ...data.size!, parts: data.parts.map(unpack) });
      else {
        console.error("Atelier 3D :", data.error);
        current = null;
        next();
      }
    };
    worker.onerror = () => {
      worker = null;
      if (current) here(current);
    };
  } catch {
    worker = null;
  }
  return worker;
}

const unpack = ({ attrs, index, box, ball, ...part }: Crate) => {
  const geo = new THREE.BufferGeometry();
  for (const [name, array, size] of attrs) geo.setAttribute(name, new THREE.BufferAttribute(array, size));
  if (index) geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.boundingBox = new THREE.Box3(new THREE.Vector3().fromArray(box), new THREE.Vector3().fromArray(box, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3().fromArray(ball), ball[3]);
  return { ...part, geo };
};

const here = (j: Job) => setTimeout(() => finish(buildModel(j.face, j.input)));

function finish(b: Built) {
  const j = current!;
  current = null;
  j.done(b);
  next();
}

function next() {
  if (current || !queue.length) return;
  const i = Math.max(0, queue.findIndex((j) => j.near?.() !== false));
  current = queue.splice(i, 1)[0];
  const w = open();
  if (!w) return void here(current);
  const { face, input } = current;
  w.postMessage({ id: ++count, input, face: told === face ? undefined : face } satisfies Order);
  told = face;
}

export function forge(job: Job) {
  // Les maillons de la chaîne sont déjà prêts et partagés : l'assembler ici est immédiat.
  if (job.input.model === "chaine") return job.done(buildModel(job.face, job.input));
  queue = queue.filter((j) => j.who !== job.who);
  queue.push(job);
  next();
}

// Oublie les demandes d'un objet qui quitte la page.
export function forget(who: object) {
  queue = queue.filter((j) => j.who !== who);
  if (current?.who === who) current = { ...current, done: () => {} };
}

// Ouvre l'atelier pendant que la page prépare le reste.
export const wake = () => void open();
