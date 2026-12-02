// Contrôle d'une image générée : assez grande, nette, colorée (pas une image
// grise, floue ou vide comme les « places réservées » du générateur).
import { createCanvas } from "@napi-rs/canvas";

export function controle(img) {
  if (!img || img.width < 700 || img.height < 450) return { bon: false, raison: `trop petite (${img?.width}x${img?.height})` };
  const w = 240, h = Math.round((240 * img.height) / img.width);
  const c = createCanvas(w, h), x = c.getContext("2d");
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const n = w * h, L = new Float32Array(n);
  let s = 0, s2 = 0, sat = 0;
  for (let i = 0; i < n; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b; L[i] = l; s += l; s2 += l * l;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); sat += mx ? (mx - mn) / mx : 0;
  }
  const moy = s / n, ecart = Math.sqrt(s2 / n - moy * moy); sat /= n;
  // netteté : énergie des différences entre pixels voisins (Laplacien)
  let nett = 0;
  for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
    const i = yy * w + xx; nett += Math.abs(4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]);
  }
  nett /= (w - 2) * (h - 2);
  const m = { ecart: +ecart.toFixed(1), sat: +sat.toFixed(2), nett: +nett.toFixed(1) };
  if (ecart < 28) return { bon: false, raison: `trop plate ${JSON.stringify(m)}`, m };
  if (sat < 0.10) return { bon: false, raison: `grise ${JSON.stringify(m)}`, m };
  if (nett < 6) return { bon: false, raison: `floue ${JSON.stringify(m)}`, m };
  return { bon: true, m };
}
