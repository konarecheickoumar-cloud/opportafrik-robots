// Fabrique les images réalistes des scènes du film (générateur gratuit pollinations.ai).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const C = JSON.parse(readFileSync("films/35-mariama/images/consignes.json", "utf8"));
const NV = Number(process.env.NV || 3);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [nom, txt] of Object.entries(C.scenes)) {
  for (let v = 1; v <= NV; v++) {
    const f = `films/35-mariama/images/${nom}-${C.lot || ""}${v}.jpg`;
    if (existsSync(f)) continue;
    const prompt = `${txt.replaceAll("{mariama}", C.mariama)}. ${C.style}`;
    for (let k = 0; k < 4; k++) {
      const seed = 4200 + v * 53 + k * 101;
      const modele = k < 3 ? "&model=flux" : "";
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=1344&nologo=true&private=true&enhance=false&seed=${seed}${modele}&referrer=opportafrik`;
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(150_000), headers: { "User-Agent": "opportafrik-video/1.0", Referer: "https://opportafrik.com" } });
        const b = Buffer.from(await r.arrayBuffer());
        console.log(f, "essai", k + 1, r.status, r.headers.get("content-type"), b.length);
        if (r.ok && b.length > 40000 && /image/.test(r.headers.get("content-type") || "")) { writeFileSync(f, b); break; }
      } catch (e) { console.log(f, "essai", k + 1, e.message); }
      await pause(30_000);
    }
    await pause(16_000);
  }
}
