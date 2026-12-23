// Photo d'un objet personnalisé, sur fond transparent : vignettes de la galerie et image du panier.
import type { PersoProduct, PersoValues } from "@/lib/perso";
import { engine } from "./engine";
import { loadFace } from "./font";
import { forge } from "./forge";
import { modelInput, modelLook } from "./input";
import type { Built } from "./models";
import { ObjectPlayer } from "./player";

export async function snapshot(product: PersoProduct, values: PersoValues, px = 320): Promise<string | null> {
  const sh = engine();
  if (!sh) return null;
  const face = await loadFace(), input = modelInput(product, values);
  const built = await new Promise<Built>((done) => forge({ who: {}, face, input, done, near: () => false }));
  const player = new ObjectPlayer(sh.env, { still: true });
  player.show(built, face, input, modelLook(product, values));
  player.aspect = 1;
  player.tick(1 / 60, 0);
  player.stage.draw(sh, px * 2, px * 2);
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const ctx = c.getContext("2d")!, src = sh.renderer.domElement;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, src.height - px * 2, px * 2, px * 2, 0, 0, px, px);
  player.dispose();
  player.stage.dispose();
  return c.toDataURL("image/webp", 0.82);
}
