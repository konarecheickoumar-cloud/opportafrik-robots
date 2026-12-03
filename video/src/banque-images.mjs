// Fabrique la banque d'images des métiers (une fois, pas chaque jour) :
// node src/banque-images.mjs <dossier> [variantes=3] [cles=a,b]
// Générateur gratuit sans compte : image.pollinations.ai. Chaque image est
// contrôlée (taille, netteté, pas grise) ; les ratées sont refaites.
import { loadImage } from "@napi-rs/canvas";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { METIERS, consigne } from "./metiers.mjs";
import { controle } from "./qualite-image.mjs";

const OUT = process.argv[2] || "banque";
const NV = Number(process.argv[3] || 3);
const CLES = process.argv[4] ? process.argv[4].split(",") : null;
mkdirSync(OUT, { recursive: true });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function essai(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(120_000), headers: { "User-Agent": "opportafrik-video/1.0", Referer: "https://opportafrik.com" } });
    const b = Buffer.from(await r.arrayBuffer());
    if (!r.ok) return { err: `${r.status} ${b.toString("utf8", 0, 160).replace(/\s+/g, " ")}` };
    return { b };
  } catch (e) { return { err: e.message }; }
}

let ok = 0, ko = 0;
for (const [cle, , desc] of METIERS) {
  if (CLES && !CLES.includes(cle)) continue;
  for (const femme of [false, true]) {
    for (let v = 1; v <= NV; v++) {
      const f = join(OUT, `${cle}-${femme ? "f" : "h"}-${v}.jpg`);
      if (existsSync(f)) continue;
      const prompt = consigne(desc, femme);
      let fait = false;
      for (let k = 0; k < 4 && !fait; k++) {
        const seed = 1000 + v * 37 + k * 101 + (femme ? 7 : 0);
        const modele = k < 3 ? "&model=flux" : "";
        const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1216&height=832&nologo=true&private=true&seed=${seed}${modele}&referrer=opportafrik`;
        const r = await essai(url);
        if (r.b) {
          const img = await loadImage(r.b).catch(() => null);
          const c = img ? controle(img) : { bon: false, raison: "illisible" };
          console.log(`${f} essai ${k + 1} : ${img?.width}x${img?.height} ${r.b.length} o — ${c.bon ? "BON" : "refusé (" + c.raison + ")"}`);
          if (c.bon) { writeFileSync(f, r.b); fait = true; ok++; }
        } else console.log(`${f} essai ${k + 1} : ${r.err}`);
        await pause(fait ? 16_000 : 30_000);
      }
      if (!fait) ko++;
    }
  }
}
console.log(`Banque : ${ok} images faites, ${ko} manquantes.`);
