// Vase de voix : d'un son à VOICE_N hauteurs. Tout se passe dans le navigateur, le son n'est ni gardé ni envoyé.

import { VOICE_N } from "@/lib/perso";

// Forme montrée tant que rien n'est enregistré : une phrase courte.
export const VOICE_SAMPLE = "7aejosvwusnic9adhlqtvtpjea9adgkoqpmieba9bdghgeca".slice(0, VOICE_N);
export const VOICE_SECONDS = 6;
export const FRAME = 0.02; // une mesure toutes les 20 ms

export const decodeVoice = (code: string) => {
  const src = code.length === VOICE_N ? code : VOICE_SAMPLE;
  return Array.from(src, (c) => Math.max(0, parseInt(c, 36) || 0) / 35);
};
export const encodeVoice = (levels: ArrayLike<number>) =>
  Array.from({ length: VOICE_N }, (_, i) => Math.round(Math.min(1, Math.max(0, levels[i] ?? 0)) * 35).toString(36)).join("");

export const loudness = (samples: ArrayLike<number>, from = 0, to = samples.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += samples[i] * samples[i];
  return Math.sqrt(s / Math.max(1, to - from));
};
const db = (v: number) => 20 * Math.log10(Math.max(v, 1e-5));

// Garde les moments parlés (et 120 ms après chacun), au plus six secondes.
export function speech(frames: number[]) {
  const d = frames.map(db), sorted = [...d].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)] ?? -100, top = sorted[Math.floor(sorted.length * 0.97)] ?? -100;
  if (top < -46) return []; // rien qu'un bruit de fond
  // Le seuil suit l'enregistrement : au-dessus du bruit, mais jamais trop près de la voix elle-même.
  const gate = Math.min(Math.max(floor + 9, top - 34), top - 14), out: number[] = [];
  let hold = 0;
  for (const v of d) {
    hold = v > gate ? 6 : hold - 1;
    if (hold > 0) out.push(v);
  }
  return out.slice(0, Math.round(VOICE_SECONDS / FRAME));
}

// Des volumes mesurés à la silhouette du vase : `fill` est la part déjà enregistrée (le reste attend, tout fin).
export function shapeVoice(frames: number[], fill = 1): number[] | null {
  const said = speech(frames);
  if (said.length < (fill < 1 ? 6 : 0.5 / FRAME)) return null;
  const n = Math.max(4, Math.round(VOICE_N * fill));
  const bins = Array.from({ length: n }, (_, i) => {
    const a = Math.floor((i / n) * said.length), b = Math.max(a + 1, Math.floor(((i + 1) / n) * said.length));
    return said.slice(a, b).reduce((m, v) => m + v, 0) / (b - a);
  });
  const hi = Math.max(...bins), lo = Math.max(Math.min(...bins), hi - 26);
  const flat = bins.map((v) => Math.min(1, Math.max(0, (v - lo) / Math.max(5, hi - lo))));
  const soft = flat.map((v, i) => (flat[i - 1] ?? v) * 0.2 + v * 0.6 + (flat[i + 1] ?? v) * 0.2);
  return Array.from({ length: VOICE_N }, (_, i) => soft[i] ?? 0.12);
}

// Un fichier audio (message vocal, dictaphone) : mêmes mesures que le micro.
export async function measureFile(file: File) {
  const ctx = new AudioContext();
  try {
    const audio = await ctx.decodeAudioData(await file.arrayBuffer());
    // Deux minutes suffisent largement pour trouver six secondes de voix.
    const a = audio.getChannelData(0).subarray(0, audio.sampleRate * 120), step = Math.round(audio.sampleRate * FRAME);
    const frames: number[] = [];
    for (let i = 0; i + step <= a.length; i += step) frames.push(loudness(a, i, i + step));
    return frames;
  } finally {
    void ctx.close();
  }
}
