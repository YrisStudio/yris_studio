// L'atelier : les formes se calculent dans un fil séparé, la page ne s'arrête jamais de répondre.
import type { TypedArray } from "three";
import type { Face } from "./font";
import { buildModel, type Built, type ModelInput, type Part } from "./models";

export type Order = { id: number; input: ModelInput; face?: Face };
export type Crate = Omit<Part, "geo"> & {
  attrs: [name: string, array: TypedArray, size: number][];
  index: TypedArray | null;
  box: number[];
  ball: number[];
};
export type Parcel = { id: number; parts?: Crate[]; size?: Pick<Built, "w" | "h" | "d" | "flat">; error?: string };

let face: Face;

self.onmessage = ({ data }: MessageEvent<Order>) => {
  if (data.face) face = data.face;
  try {
    const { parts, w, h, d, flat } = buildModel(face, data.input), load = new Set<Transferable>();
    const send = <A extends TypedArray>(a: A) => {
      load.add(a.buffer as ArrayBuffer);
      return a;
    };
    const crates = parts.map(({ geo, ...rest }): Crate => {
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      const { min, max } = geo.boundingBox!, { center, radius } = geo.boundingSphere!;
      return {
        ...rest,
        attrs: Object.entries(geo.attributes).map(([name, a]) => [name, send(a.array), a.itemSize]),
        index: geo.index ? send(geo.index.array) : null,
        box: [...min, ...max],
        ball: [...center, radius],
      };
    });
    self.postMessage({ id: data.id, parts: crates, size: { w, h, d, flat } } satisfies Parcel, { transfer: [...load] });
  } catch (e) {
    self.postMessage({ id: data.id, error: e instanceof Error ? e.message : String(e) } satisfies Parcel);
  }
};
