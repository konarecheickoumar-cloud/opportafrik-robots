// Vidéo du jour au style « Flash info » (modèle choisi par le propriétaire le
// 02/12/2026 : sa meilleure vidéo, « Flash info : 3 395 offres ouvertes ») :
// bandeau EN DIRECT · OPPORTAFRIK INFO, gros chiffre, bandeau défilant « À LA
// UNE » avec les chiffres par pays, sous-titres mot à mot surlignés, voix
// Piper siwis (src/voix.py) et SA chanson (musique/chanson-flash-info.m4a),
// baissée sous la voix. Puis 3 vraies offres avec image du métier, logo,
// lieu, contrat et jours restants. Animation image par image (30 i/s), 1080 x 1920.
//
//   node src/video-images.mjs <dossier_donnees> <dossier_voix> <sortie.mp4>
// <dossier_donnees> contient offres.json (+ photo-i.jpg, logo-i.*) fabriqué
// par src/images-donnees.mjs.
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [DATA, VOIX, SORTIE] = process.argv.slice(2);
const TMP = join(dirname(SORTIE), "tmp-video-images");
mkdirSync(TMP, { recursive: true });
for (const [f, w] of [["Inter-Bold.otf", "Bold"], ["Inter-ExtraBold.otf", "ExtraBold"], ["Inter-Black.otf", "Black"]]) {
  GlobalFonts.registerFromPath(join(ROOT, "fonts", f), `Inter ${w}`);
}
const W = 1080, H = 1920, FPS = 30;
const C = { navy: "#0B1F36", navy2: "#0F2D4A", capri: "#00BFFF", rose: "#DA1884", gris: "#64748B", fond: "#F3F7FB" };
const font = (w, px) => `${px}px "Inter ${w}"`;

// ---------------------------------------------------------------- textes
const PREP = { ML: "au Mali", CI: "en Côte d'Ivoire", SN: "au Sénégal", BF: "au Burkina Faso", GN: "en Guinée", NE: "au Niger", TG: "au Togo", BJ: "au Bénin" };
const CAT = { emploi: "Emploi", stage: "Stage", concours: "Concours", bourse: "Bourse", volontariat: "Volontariat", "ong-international": "ONG" };
const CONTRAT = { cdi: "CDI", cdd: "CDD", stage: "Stage", consultance: "Consultance", freelance: "Freelance", temps_partiel: "Temps partiel", volontariat: "Volontariat" };
const SIGLES = new Set(["TIC", "ERP", "RH", "ONG", "IT", "SIG", "BTP", "CDI", "CDD", "PNUD", "UNICEF", "OMS", "FAO", "BAD", "UEMOA", "CEDEAO", "PAM", "HCR", "QHSE", "HSE", "IA", "VIH", "SIDA", "DAF", "DG", "DRH", "BCEAO", "UE", "USAID", "GIZ", "SNV", "SAV", "GPS", "PME", "BIT", "UNOPS", "MSF", "SA", "SARL", "SAS"]);
const majuscules = (t) => { const l = t.replace(/[^A-Za-zÀ-ÿ]/g, ""); return l.length > 6 && l === l.toUpperCase(); };
function casse(t, garder = new Set(), force = false) {
  if (!force && !majuscules(t)) return t;
  return t.toLowerCase().split(/(\s+)/).map((m, i) => {
    const up = m.toUpperCase();
    if (SIGLES.has(up.replace(/[^A-Z]/g, "")) || garder.has(up)) return up;
    return i === 0 ? m.charAt(0).toUpperCase() + m.slice(1) : m;
  }).join("");
}
function orgNet(org) {
  if (!org) return org;
  if (!majuscules(org)) return org.trim();
  return org.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(De|Du|Des|La|Le|Les|Et|En)\b/g, (m) => m.toLowerCase()).replace(/^(\p{L})/u, (m) => m.toUpperCase())
    .split(" ").map((m) => SIGLES.has(m.toUpperCase()) ? m.toUpperCase() : m).join(" ");
}
function titreNet(title, org) {
  let t = String(title || "").replace(/\s*\((?:e|es|s|ne|le)\)/gi, "").replace(/^(?:un|une|des)\s+(?=\p{L})/iu, "").replace(/\s+/g, " ").trim();
  const enMaj = majuscules(t);
  t = t.replace(/^.{0,80}?\brecrut(?:e|ent)\b\s*(?::|-|–)?\s*(?:(?:un|une|des|plusieurs)\b\s*)?/i, (m) => /^(plusieurs)/i.test(m.split(/recrut(?:e|ent)/i)[1]?.trim() || "") ? "Plusieurs " : "");
  t = t.replace(/\s*\(?\b(?:h\s*\/\s*f|f\s*\/\s*h|m\s*\/\s*f)\b\)?/gi, "").replace(/\s+/g, " ").trim();
  const garder = new Set(String(org || "").toUpperCase().split(/\s+/).filter((m) => m.length <= 5));
  t = casse(t || String(title), garder, enMaj);
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const propre = (t) => String(t)
  .replace(/\((?:e|s|es|ne|le|ice|rice)\)/gi, "")
  .replace(/\((?:h\/f|f\/h|m\/f)\)|\b(?:h\/f|f\/h)\b/gi, "")
  .replace(/\bCDI\b/g, "C. D. I.").replace(/\bCDD\b/g, "C. D. D.")
  .replace(/[()«»"“”]/g, " ").replace(/\s*[/|]\s*/g, ", ").replace(/\s+/g, " ").trim();
const jours = (o) => o.limite ? Math.ceil((Date.parse(o.limite) - Date.now()) / 864e5) : null;

// ---------------------------------------------------------------- dessin
function rond(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function lignes(ctx, text, maxW, maxL) {
  const mots = String(text).split(/\s+/); const out = []; let cur = "";
  for (const m of mots) { const t = cur ? cur + " " + m : m; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { out.push(cur); cur = m; } }
  if (cur) out.push(cur);
  if (out.length > maxL) { out.length = maxL; out[maxL - 1] = out[maxL - 1].replace(/\s*\S*$/, "") + "…"; }
  return out;
}
const grad = (ctx, x0, x1) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, C.capri); g.addColorStop(1, C.rose); return g; };
function texteCentre(ctx, t, y, px, col, w = "Black") {
  ctx.font = font(w, px); ctx.textAlign = "center"; const tw = ctx.measureText(t).width;
  ctx.fillStyle = col === "grad" ? grad(ctx, W / 2 - tw / 2, W / 2 + tw / 2) : col; ctx.fillText(t, W / 2, y); ctx.textAlign = "left";
}
// Agrandit (s) ce que dessine f autour du point (cx, cy).
function zoomEn(ctx, cx, cy, s, f) { if (s <= 0) return; ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy); f(); ctx.restore(); }
// Courbes d'animation
const clamp = (x) => Math.max(0, Math.min(1, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

const rnd = (k) => { const x = Math.sin(k * 999.13) * 43758.5453; return x - Math.floor(x); };
function fond(ctx, t) {
  ctx.fillStyle = "#081d33"; ctx.fillRect(0, 0, W, H);
  const blob = (x, y, r, col) => { const b = ctx.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, col); b.addColorStop(1, "rgba(8,29,51,0)"); ctx.fillStyle = b; ctx.fillRect(0, 0, W, H); };
  blob(540 + 320 * Math.sin(t * 0.5), 560 + 220 * Math.cos(t * 0.4), 760, "rgba(0,191,255,0.30)");
  blob(540 - 340 * Math.sin(t * 0.45), 1450 + 180 * Math.sin(t * 0.7), 820, "rgba(218,24,132,0.30)");
  // sol quadrillé en perspective qui défile
  ctx.save(); ctx.strokeStyle = "rgba(0,191,255,0.22)"; ctx.lineWidth = 3;
  const hz = 1180, vx = W / 2;
  for (let k = -12; k <= 12; k++) { ctx.beginPath(); ctx.moveTo(vx + k * 18, hz); ctx.lineTo(vx + k * 260, H); ctx.stroke(); }
  const off = (t * 0.9) % 1;
  for (let k = 0; k < 12; k++) { const z = (k + off) / 12; const y = hz + (H - hz) * z * z; ctx.globalAlpha = z; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();
  // particules lumineuses
  for (let k = 0; k < 26; k++) {
    const x = rnd(k) * W, y = ((rnd(k + 50) * 2200 - (t * (30 + rnd(k + 9) * 60)) % 2200) + 2200) % 2200 - 140, r = 3 + rnd(k + 3) * 9;
    ctx.globalAlpha = 0.15 + rnd(k + 7) * 0.35; ctx.fillStyle = k % 3 ? C.capri : C.rose;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
// Bandeaux de chaîne d'info : EN DIRECT en haut, « À LA UNE » défilant en bas.
function hud(ctx, t, ticker, icone) {
  ctx.save();
  ctx.font = font("Black", 32); const lab = "EN DIRECT"; const lw = ctx.measureText(lab).width;
  ctx.fillStyle = C.rose; rond(ctx, 52, 70, lw + 90, 66, 33); ctx.fill();
  ctx.globalAlpha = Math.floor(t * 2) % 2 ? 1 : 0.3; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(52 + 36, 103, 10, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff"; ctx.fillText(lab, 52 + 60, 115);
  ctx.font = font("ExtraBold", 32); let x = 52 + lw + 110;
  ctx.fillText("OPPORTAFRIK", x, 115); x += ctx.measureText("OPPORTAFRIK ").width; ctx.fillStyle = C.capri; ctx.fillText("INFO", x, 115);
  if (icone) { ctx.save(); rond(ctx, W - 52 - 82, 62, 82, 82, 20); ctx.clip(); ctx.drawImage(icone, W - 52 - 82, 62, 82, 82); ctx.restore(); }
  // bandeau défilant
  const y = H - 120 - 84;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, y, W, 84);
  ctx.font = font("Bold", 32); const tw = ctx.measureText(ticker).width;
  ctx.fillStyle = C.navy2; let tx = 200 - ((t * 230) % tw);
  ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, 84); ctx.clip();
  while (tx < W) { ctx.fillText(ticker, tx, y + 54); tx += tw; }
  ctx.restore();
  ctx.font = font("Black", 30); const uw = ctx.measureText("À LA UNE").width + 48;
  ctx.fillStyle = C.capri; ctx.fillRect(0, y, uw, 84); ctx.fillStyle = C.navy2; ctx.fillText("À LA UNE", 24, y + 53);
  ctx.font = font("ExtraBold", 30); ctx.fillStyle = "#bfe9fb"; ctx.textAlign = "center";
  const site = "WWW.OPPORTAFRIK.COM"; ctx.fillText(site.split("").join(String.fromCharCode(8202)), W / 2, H - 58); ctx.textAlign = "left";
  ctx.restore();
}
// Gros chiffre « qui claque », avec un léger décalage bleu/rose au début.
function glitch(ctx, txt, y, px, lt, a) {
  if (lt < a) return;
  const p = easeOut((lt - a) / 0.22), sc = 2.8 - 1.8 * p, g = lt - a < 0.7 ? rnd(Math.floor(lt * 30)) * 30 - 15 : 0;
  ctx.save(); ctx.globalAlpha = clamp((lt - a) / 0.07); ctx.translate(W / 2, y - px * 0.35); ctx.scale(sc, sc); ctx.translate(-W / 2, -(y - px * 0.35));
  ctx.font = font("Black", px); ctx.textAlign = "center";
  ctx.globalAlpha *= 0.9; ctx.fillStyle = C.capri; ctx.fillText(txt, W / 2 + g, y - g / 3);
  ctx.fillStyle = C.rose; ctx.fillText(txt, W / 2 - g, y + g / 3);
  ctx.globalAlpha = 1; ctx.fillStyle = "#fff"; ctx.fillText(txt, W / 2, y);
  ctx.restore();
}
// Mot qui « tombe » sur l'écran (grand puis normal).
function claque(ctx, txt, y, px, col, lt, a, from = 2.4) {
  if (lt < a) return;
  const p = easeOut((lt - a) / 0.22), sc = from - (from - 1) * p;
  ctx.save(); ctx.globalAlpha = clamp((lt - a) / 0.07); ctx.translate(W / 2, y - px * 0.35); ctx.scale(sc, sc); ctx.translate(-W / 2, -(y - px * 0.35));
  let size = px; ctx.font = font("Black", size); while (ctx.measureText(txt).width > W - 60 && size > 40) { size -= 4; ctx.font = font("Black", size); }
  texteCentre(ctx, txt, y, size, col); ctx.restore();
}
function pilule(ctx, txt, y, px, bg, fg, lt, a, eclair = false) {
  if (lt < a) return;
  const p = back((lt - a) / 0.35);
  ctx.save(); ctx.globalAlpha = clamp(p); ctx.font = font("Black", px);
  while (ctx.measureText(txt).width + px * 2.1 > W - 50 && px > 24) { px -= 2; ctx.font = font("Black", px); }
  const ew = eclair ? px * 0.95 : 0, tw = ctx.measureText(txt).width + px * 1.1 + ew, h = px * 1.55;
  ctx.translate(W / 2, y); ctx.scale(p, p); ctx.fillStyle = bg; rond(ctx, -tw / 2, -h / 2, tw, h, h / 2); ctx.fill();
  if (eclair) { // petit éclair jaune (les émojis ne s'affichent pas ici)
    const x0 = -tw / 2 + px * 0.55, u = px / 10;
    ctx.fillStyle = "#FFD60A"; ctx.beginPath(); ctx.moveTo(x0 + 5 * u, -6 * u); ctx.lineTo(x0, 1 * u); ctx.lineTo(x0 + 3.2 * u, 1 * u); ctx.lineTo(x0 + 1.5 * u, 7 * u);
    ctx.lineTo(x0 + 6.5 * u, -0.8 * u); ctx.lineTo(x0 + 3.3 * u, -0.8 * u); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.fillText(txt, ew / 2, px * 0.36); ctx.restore();
}
function pastilleSite(ctx, y, px = 34, clair = true) {
  ctx.font = font("ExtraBold", px);
  const a = "opport", b = "afrik", c = ".com"; const tw = ctx.measureText(a + b + c).width;
  const w = tw + 2 * px, h = px * 1.9, x = (W - w) / 2;
  ctx.fillStyle = clair ? "#fff" : C.navy2; rond(ctx, x, y, w, h, h / 2); ctx.fill();
  let cx = x + px; const by = y + h / 2 + px * 0.36;
  ctx.fillStyle = clair ? C.navy2 : "#fff"; ctx.fillText(a, cx, by); cx += ctx.measureText(a).width;
  ctx.fillStyle = clair ? C.rose : C.capri; ctx.fillText(b, cx, by); cx += ctx.measureText(b).width;
  ctx.fillStyle = clair ? C.navy2 : "#fff"; ctx.fillText(c, cx, by);
  return { x, w, h };
}
function epingle(ctx, x, y, r, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(x, y + r * 2.1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, r * 0.42, 0, 7); ctx.fill();
}
// Image recadrée pour remplir (object-fit: cover), avec zoom lent.
function photo(ctx, img, x, y, w, h, r, zoom = 1) {
  ctx.save(); rond(ctx, x, y, w, h, r); ctx.clip();
  if (img) {
    // le bas de l'image générée (petite marque) est toujours coupé
    const sw = img.width, sh = Math.round(img.height * 0.92);
    const s = Math.max(w / sw, h / sh) * zoom;
    const iw = sw * s, ih = sh * s;
    ctx.drawImage(img, 0, 0, sw, sh, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  } else { ctx.fillStyle = grad(ctx, x, x + w); ctx.fillRect(x, y, w, h); }
  ctx.restore();
}
function barreProgres(ctx, scenes, iScene, p) {
  const n = scenes.length, gap = 10, x0 = 50, w = (W - 100 - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = "rgba(255,255,255,0.25)"; rond(ctx, x0 + i * (w + gap), 40, w, 8, 4); ctx.fill();
    const f = i < iScene ? 1 : i === iScene ? p : 0;
    if (f > 0) { ctx.fillStyle = "#fff"; rond(ctx, x0 + i * (w + gap), 40, Math.max(8, w * f), 8, 4); ctx.fill(); }
  }
}

// Sous-titres : 3-4 mots à la fois, le mot dit est surligné en bleu Capri.
function sousTitres(ctx, mots, t) {
  if (!mots.length) return;
  let k = mots.findIndex((m) => t < m.fin); if (k < 0) k = mots.length - 1;
  if (t < mots[0].debut - 0.05) return;
  const g0 = mots[k].groupe; const groupe = mots.filter((m) => m.groupe === g0);
  ctx.font = font("Black", 62);
  const esp = 18, larg = groupe.map((m) => ctx.measureText(m.mot).width);
  // une ou deux lignes
  const total = larg.reduce((s, x) => s + x, 0) + esp * (groupe.length - 1);
  let rangs = [groupe.map((_, i) => i)];
  if (total > 880) { const mid = Math.ceil(groupe.length / 2); rangs = [groupe.slice(0, mid).map((_, i) => i), groupe.slice(mid).map((_, i) => i + mid)]; }
  const y0 = 1580 - (rangs.length - 1) * 84;
  rangs.forEach((rg, ri) => {
    const tw = rg.reduce((s, i) => s + larg[i], 0) + esp * (rg.length - 1);
    let x = (W - tw) / 2 - 30; const y = y0 + ri * 84;
    for (const i of rg) {
      const m = groupe[i], actif = m === mots[k];
      if (actif) { ctx.fillStyle = C.capri; rond(ctx, x - 12, y - 58, larg[i] + 24, 78, 16); ctx.fill(); }
      ctx.lineWidth = 10; ctx.strokeStyle = actif ? "rgba(0,0,0,0)" : "rgba(11,31,54,0.85)"; ctx.lineJoin = "round";
      if (!actif) ctx.strokeText(m.mot, x, y);
      ctx.fillStyle = actif ? C.navy : t >= m.debut ? "#fff" : "rgba(255,255,255,0.6)"; ctx.fillText(m.mot, x, y);
      x += larg[i] + esp;
    }
  });
}

// ---------------------------------------------------------------- scènes
function sceneFlash(ctx, t, d, S) {
  pilule(ctx, S.titre, 360, 50, C.rose, "#fff", t, 0.05, true);
  glitch(ctx, S.total.toLocaleString("fr-FR").replace(/ | /g, " "), 720, 300, t, 0.1);
  claque(ctx, S.label || "OFFRES OUVERTES", 900, 118, "#fff", t, 0.5);
  pilule(ctx, S.prepMaj, 1040, 56, C.capri, C.navy, t, 0.9);
  if (t > 1.5) { ctx.globalAlpha = clamp((t - 1.5) / 0.3); texteCentre(ctx, "Emplois · Stages · Concours · Bourses", 1200, 44, "#cfe9f7", "Bold"); ctx.globalAlpha = 1; }
}
function sceneAccroche(ctx, t, d, S) {
  const { ville, photos, n } = S;
  // étiquette lieu
  const a = easeOut(t / 0.4);
  ctx.globalAlpha = a;
  ctx.font = font("Black", 40); const lab = `${ville.toUpperCase()} · ${S.etiquette || "NOUVELLES OFFRES"}`; const lw = ctx.measureText(lab).width;
  epingle(ctx, (W - lw) / 2 - 34, 268, 16, C.rose);
  ctx.fillStyle = "#FF5FB4"; ctx.textAlign = "left"; ctx.fillText(lab, (W - lw) / 2, 290);
  ctx.globalAlpha = 1;
  claque(ctx, S.mots?.[0] || "ILS RECRUTENT", 440, 118, "#fff", t, 0.1);
  claque(ctx, S.mots?.[1] || "AUJOURD'HUI", 570, 118, C.rose, t, 0.3);
  // 3 photos en éventail
  const pos = [[-300, -0.10], [0, 0], [300, 0.10]];
  photos.slice(0, 3).forEach((img, i) => {
    const p = back((t - 0.5 - i * 0.18) / 0.5); if (p <= 0) return;
    const [dx, rot] = pos[i];
    ctx.save(); ctx.translate(W / 2 + dx, 900 + (i === 1 ? -20 : 20)); ctx.rotate(rot); ctx.scale(p, p);
    ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#fff"; rond(ctx, -150, -200, 300, 400, 28); ctx.fill(); ctx.shadowColor = "transparent";
    photo(ctx, img, -138, -188, 276, 376, 20, 1 + 0.04 * Math.sin(t));
    ctx.restore();
  });
  // bouton pulsant
  const p = easeOut((t - 1.2) / 0.4);
  if (p > 0) {
    const pul = 1 + 0.05 * Math.sin(t * 7);
    ctx.save(); ctx.globalAlpha = p; ctx.translate(W / 2, 1230); ctx.scale(pul, pul);
    ctx.font = font("Black", 44); const tx = `${n} offres à voir`; const tw = ctx.measureText(tx).width + 90;
    ctx.fillStyle = C.rose; rond(ctx, -tw / 2, -50, tw, 100, 50); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText(tx, 0, 16); ctx.textAlign = "left"; ctx.restore();
  }
}

function sceneOffre(ctx, t, d, S) {
  const { o, i, n, img, logo, pays } = S;
  texteCentre(ctx, `OFFRE ${i + 1} / ${n}`, 250, 46, C.capri);
  // photo
  const pe = easeOut(t / 0.45);
  const x = 90, w = W - 180, y = 300, h = 600;
  ctx.save(); ctx.globalAlpha = pe; ctx.translate(0, (1 - pe) * 80);
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20;
  ctx.fillStyle = C.navy; rond(ctx, x, y, w, h, 40); ctx.fill(); ctx.shadowColor = "transparent";
  photo(ctx, img, x, y, w, h, 40, 1.02 + 0.08 * (t / d));
  ctx.restore();
  // carte d'information qui monte
  const ce = back((t - 0.25) / 0.5); if (ce <= 0) return;
  const org = o.organisation || "Employeur non indiqué";
  ctx.font = font("Black", 54); const titre = lignes(ctx, o.titreNet, w - 100, 3);
  const cy = 820 + (1 - ce) * 300, ch = 250 + titre.length * 66 + 90;
  ctx.save(); ctx.globalAlpha = clamp(ce);
  ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18;
  ctx.fillStyle = "#fff"; rond(ctx, x + 20, cy, w - 40, ch, 36); ctx.fill(); ctx.shadowColor = "transparent";
  // NOUVEAU
  ctx.font = font("Black", 28); const nw = ctx.measureText("NOUVEAU").width + 36;
  ctx.fillStyle = C.capri; rond(ctx, x + w - 40 - nw, cy - 24, nw, 50, 14); ctx.fill();
  ctx.fillStyle = C.navy; ctx.fillText("NOUVEAU", x + w - 40 - nw + 18, cy + 10);
  // logo (place vide si aucun logo : jamais d'initiales)
  const lx = x + 60, ly = cy + 50;
  ctx.fillStyle = C.fond; rond(ctx, lx, ly, 120, 120, 24); ctx.fill();
  ctx.strokeStyle = "#E2E8F0"; ctx.lineWidth = 3; rond(ctx, lx, ly, 120, 120, 24); ctx.stroke();
  if (logo) {
    const s = Math.min(100 / logo.width, 100 / logo.height);
    ctx.drawImage(logo, lx + 60 - logo.width * s / 2, ly + 60 - logo.height * s / 2, logo.width * s, logo.height * s);
  }
  ctx.fillStyle = C.navy2; ctx.font = font("ExtraBold", 38);
  const ol = lignes(ctx, org, w - 280, 2);
  ol.forEach((l, k) => ctx.fillText(l, lx + 150, ly + (ol.length > 1 ? 40 : 55) + k * 44));
  const ligneLieu = ly + (ol.length > 1 ? 128 : 108);
  epingle(ctx, lx + 162, ligneLieu - 14, 11, C.rose);
  ctx.fillStyle = C.gris; ctx.font = font("Bold", 32); ctx.fillText([o.ville, pays.nom].filter(Boolean).join(", "), lx + 184, ligneLieu);
  // titre
  let ty = cy + 250;
  ctx.fillStyle = C.navy; ctx.font = font("Black", 54);
  for (const l of titre) { ctx.fillText(l, x + 60, ty); ty += 66; }
  // étiquettes + jours restants
  const chips = [...new Set([CONTRAT[o.contrat], CAT[o.categorie]].filter(Boolean))].slice(0, 2);
  let cx = x + 60; ctx.font = font("ExtraBold", 30);
  for (const c of chips) {
    const cw = ctx.measureText(c).width + 40;
    ctx.fillStyle = "#E0F6FF"; rond(ctx, cx, ty - 14, cw, 56, 14); ctx.fill();
    ctx.fillStyle = "#0369A1"; ctx.fillText(c, cx + 20, ty + 25); cx += cw + 14;
  }
  const j = jours(o);
  const badge = j && j >= 1 ? `Encore ${j} jour${j > 1 ? "s" : ""}` : "Publiée cette semaine";
  const pul = j && j <= 7 ? 1 + 0.06 * Math.max(0, Math.sin(t * 6)) : 1;
  ctx.font = font("Black", 30); const bw = ctx.measureText(badge).width + 40;
  ctx.save(); ctx.translate(x + w - 60 - bw / 2, ty + 14); ctx.scale(pul, pul);
  ctx.fillStyle = j && j <= 7 ? C.rose : "#FDE7F3"; rond(ctx, -bw / 2, -28, bw, 56, 14); ctx.fill();
  ctx.fillStyle = j && j <= 7 ? "#fff" : "#9D174D"; ctx.textAlign = "center"; ctx.fillText(badge, 0, 11); ctx.textAlign = "left";
  ctx.restore();
  ctx.restore();
}

function sceneReflexe(ctx, t, d, S) {
  claque(ctx, "LE BON RÉFLEXE", 500, 104, "#cfe9f7", t, 0);
  const url = "opportafrik.com", n = Math.floor(clamp((t - 0.6) / 1.0) * url.length), cur = Math.floor(t * 4) % 2 ? "|" : "";
  const p = back(t / 0.35);
  ctx.save(); ctx.translate(W / 2, 735); ctx.scale(p, p);
  ctx.shadowColor = "rgba(0,191,255,0.75)"; ctx.shadowBlur = 70 + 40 * Math.sin(t * 8);
  ctx.fillStyle = "#fff"; rond(ctx, -480, -95, 960, 190, 95); ctx.fill(); ctx.shadowColor = "transparent";
  ctx.strokeStyle = C.navy2; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(-385, -12, 30, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-363, 10); ctx.lineTo(-335, 38); ctx.stroke();
  ctx.font = font("Black", 86); ctx.fillStyle = C.navy; ctx.fillText(url.slice(0, n), -300, 30);
  ctx.fillStyle = C.capri; ctx.fillText(cur, -300 + ctx.measureText(url.slice(0, n)).width, 30);
  ctx.restore();
  if (t > 1.8) { const q = clamp((t - 1.8) / 0.5); ctx.strokeStyle = C.capri; ctx.lineWidth = 8; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.arc(W / 2, 735, q * 400, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  pilule(ctx, "100 % GRATUIT · SANS INSCRIPTION", 1010, 50, C.capri, C.navy, t, 1.9);
  if (t > 2.3) { ctx.globalAlpha = clamp((t - 2.3) / 0.3); texteCentre(ctx, `${S.totalTous.toLocaleString("fr-FR").replace(/ | /g, " ")} offres dans 8 pays d'Afrique`, 1170, 46, "#fff", "ExtraBold"); ctx.globalAlpha = 1; }
}

// Classement des 8 pays (dimanche) : barres qui poussent, le pays du jour en rose.
function sceneClassement(ctx, t, d, S) {
  pilule(ctx, "QUI RECRUTE LE PLUS ?", 300, 50, C.rose, "#fff", t, 0.05, true);
  const rows = S.rang, max = rows[0][1], x0 = 90, xb = x0 + 360, wMax = W - xb - 200;
  rows.forEach(([c, n], i) => {
    const a = easeOut((t - 0.3 - i * 0.12) / 0.5); if (a <= 0) return;
    const y = 420 + i * 118, w = Math.max(30, wMax * (n / max) * a), moi = c === S.code;
    ctx.globalAlpha = clamp(a); ctx.textAlign = "left";
    ctx.fillStyle = moi ? C.rose : i === 0 ? C.capri : "rgba(255,255,255,0.22)"; rond(ctx, xb, y, w, 84, 20); ctx.fill();
    ctx.fillStyle = moi ? "#FF8FCB" : "#fff"; ctx.font = font("Black", 38);
    ctx.fillText(`${i + 1}. ${S.noms[c] ?? c}`, x0, y + 56);
    ctx.fillStyle = "#fff"; ctx.font = font("Black", 40);
    ctx.fillText(Math.round(n * a).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " "), xb + w + 18, y + 56);
    ctx.globalAlpha = 1;
  });
  if (t > 1.6) { ctx.globalAlpha = clamp((t - 1.6) / 0.3); texteCentre(ctx, "offres ouvertes en ce moment", 1420, 44, "#cfe9f7", "Bold"); ctx.globalAlpha = 1; }
}

function sceneFin(ctx, t, d, S) {
  const s = back(t / 0.5);
  ctx.save(); ctx.translate(W / 2, 420); ctx.scale(s, s); ctx.rotate((1 - clamp(s)) * Math.PI / 2);
  ctx.shadowColor = "rgba(0,191,255,0.65)"; ctx.shadowBlur = 130;
  if (S.icone) { ctx.save(); rond(ctx, -150, -150, 300, 300, 70); ctx.clip(); ctx.drawImage(S.icone, -150, -150, 300, 300); ctx.restore(); }
  ctx.restore();
  if (t > 0.3) {
    ctx.globalAlpha = clamp((t - 0.3) / 0.3); ctx.font = font("Black", 130); ctx.textAlign = "left";
    const a = "Opport", b = "afrik", wa = ctx.measureText(a).width, wb = ctx.measureText(b).width, x0 = (W - wa - wb) / 2;
    ctx.fillStyle = "#fff"; ctx.fillText(a, x0, 760); ctx.fillStyle = grad(ctx, x0 + wa, x0 + wa + wb); ctx.fillText(b, x0 + wa, 760); ctx.globalAlpha = 1;
  }
  pilule(ctx, "www.opportafrik.com", 880, 62, C.capri, C.navy, t, 0.6);
  if (t > 0.9) { ctx.globalAlpha = clamp((t - 0.9) / 0.3); texteCentre(ctx, "Emplois · Stages · Concours · Appels d'offres · Bourses", 1030, 36, "#cfe9f7", "Bold"); ctx.globalAlpha = 1; }
  claque(ctx, "ABONNE-TOI", 1200, 120, C.rose, t, 1.1);
  if (t > 1.5) {
    ctx.globalAlpha = clamp((t - 1.5) / 0.3);
    texteCentre(ctx, "@opportafrik · TikTok · YouTube · Facebook · Instagram", 1290, 34, "#fff", "ExtraBold");
    texteCentre(ctx, "Dis-nous en commentaire", 1430, 52, "#fff", "ExtraBold");
    texteCentre(ctx, "quel métier tu cherches", 1500, 52, C.capri, "ExtraBold");
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- programme
const data = JSON.parse(readFileSync(join(DATA, "offres.json"), "utf8"));
const offres = data.offres.slice(0, 3).map((o) => ({ ...o, organisation: orgNet(o.organisation), titreNet: titreNet(o.title, o.organisation) }));
// Ville de l'accroche : celle de la majorité des offres, sinon le pays.
const villes = offres.map((o) => o.ville).filter(Boolean);
const ville = villes.find((v) => villes.filter((x) => x === v).length * 2 > offres.length) || data.pays.nom;
const prep = PREP[data.pays.code] ?? `en ${data.pays.nom}`;
const charger = async (f) => { try { return f && existsSync(join(DATA, f)) ? await loadImage(readFileSync(join(DATA, f))) : null; } catch { return null; } };
const photos = await Promise.all(offres.map((o) => charger(o.photo?.fichier)));
const logos = await Promise.all(offres.map((o) => charger(o.logo)));
const iconeF = join(ROOT, "icone.png");
const icone = existsSync(process.env.ICONE || "") ? await loadImage(readFileSync(process.env.ICONE)) : existsSync(iconeF) ? await loadImage(readFileSync(iconeF)) : null;

// Voix (dit) et sous-titres (écrit) de chaque scène.
const SITE = "Opportafrique point com";
const Prep = prep.replace(/^au /, "Au ").replace(/^en /, "En ");
const nb = (n) => Number(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ");
// Bandeau « À LA UNE » : chiffres par pays (le pays du jour avec son vrai total).
const parPays = { ...(data.parPays || {}), [data.pays.code]: data.total };
const NOMS = { ML: "Mali", CI: "Côte d'Ivoire", SN: "Sénégal", BF: "Burkina Faso", GN: "Guinée", NE: "Niger", TG: "Togo", BJ: "Bénin" };
const totalTous = Object.values(parPays).reduce((a, b) => a + (Number(b) || 0), 0);
const TICKER = `●  EN CE MOMENT SUR OPPORTAFRIK  ●  ${nb(totalTous)} offres ouvertes  ●  ` +
  Object.entries(parPays).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${NOMS[c] ?? c} : ${nb(n)}`).join("  ●  ") + "  ";
const ordinal = ["", "Ensuite, ", "Et enfin, "];
// Thème du jour (choisi par images-donnees.mjs) : même modèle, angle différent.
const ch = data.chiffre ? nb(data.chiffre) : null;
let THEME = process.env.THEME_FORCE || data.theme || "recrutements";
if (["urgent", "debutants", "semaine"].includes(THEME) && !ch) THEME = "recrutements";
const OU = ville === data.pays.nom ? Prep : ville;
const NOMS_PAYS = { ML: "le Mali", CI: "la Côte d'Ivoire", SN: "le Sénégal", BF: "le Burkina Faso", GN: "la Guinée", NE: "le Niger", TG: "le Togo", BJ: "le Bénin" };
const rang = Object.entries(parPays).sort((a, b) => b[1] - a[1]);
if (THEME === "classement" && rang.length < 3) THEME = "recrutements";
const T = {
  recrutements: { titre: `LES RECRUTEMENTS EN COURS ${prep.toUpperCase()}`, total: data.total, label: "OFFRES OUVERTES", sous: "EN CE MOMENT",
    dit: `Les recrutements en cours ${prep} ! ${nb(data.total)} offres sont ouvertes, en ce moment.`,
    mots: ["ILS RECRUTENT", "AUJOURD'HUI"], etiquette: "NOUVELLES OFFRES", accroche: `${OU} : regarde vite ces offres qui viennent de tomber !` },
  urgent: { titre: `ÇA FERME BIENTÔT ${prep.toUpperCase()}`, total: data.chiffre, label: "OFFRES FERMENT", sous: "DANS MOINS DE 7 JOURS",
    dit: `Attention ! ${Prep}, ${ch} offres ferment dans moins de sept jours.`,
    mots: ["DERNIERS", "JOURS"], etiquette: "POSTULE VITE", accroche: `${OU} : ne rate pas ces offres, la date limite approche !` },
  debutants: { titre: `SANS EXPÉRIENCE ? ${prep.toUpperCase()}`, total: data.chiffre, label: "STAGES OUVERTS", sous: "POUR BIEN DÉBUTER",
    dit: `Pas encore d'expérience ? ${Prep}, ${ch} stages sont ouverts en ce moment.`,
    mots: ["POUR", "DÉBUTER"], etiquette: "STAGES ET PREMIERS POSTES", accroche: `${OU} : voici des offres pour commencer ta carrière !` },
  semaine: { titre: `CETTE SEMAINE ${prep.toUpperCase()}`, total: data.chiffre, label: "NOUVELLES OFFRES", sous: "EN 7 JOURS",
    dit: `Cette semaine ${prep}, ${ch} nouvelles offres sont tombées !`,
    mots: ["LE TOP DE", "LA SEMAINE"], etiquette: "CETTE SEMAINE", accroche: `${OU} : voici les offres à ne pas rater cette semaine !` },
  classement: { mots: ["ET CHEZ TOI ?", "ILS RECRUTENT"], etiquette: "NOUVELLES OFFRES",
    dit: rang.length >= 3 ? `Quel pays recrute le plus en ce moment ? Numéro un : ${NOMS_PAYS[rang[0][0]]}, avec ${nb(rang[0][1])} offres. Deuxième : ${NOMS_PAYS[rang[1][0]]}, ${nb(rang[1][1])}. Troisième : ${NOMS_PAYS[rang[2][0]]}, ${nb(rang[2][1])}.` : "",
    accroche: `Et ${prep} ? Regarde ces offres qui viennent de tomber !` },
}[THEME];
const scenes = [
  THEME === "classement"
    ? { draw: sceneClassement, S: { rang, code: data.pays.code, noms: NOMS }, dit: T.dit, ecrit: T.dit }
    : { draw: sceneFlash, S: { total: Number(T.total), titre: T.titre, label: T.label, prepMaj: T.sous }, dit: T.dit, ecrit: T.dit },
  { draw: sceneAccroche, S: { ville, photos, n: offres.length, mots: T.mots, etiquette: T.etiquette },
    dit: T.accroche, ecrit: T.accroche },
  ...offres.map((o, i) => {
    const j = jours(o);
    const fin = j && j >= 1 && j <= 10 ? (j === 1 ? " Attention, il ne reste qu'un jour !" : ` Il reste ${j} jours pour postuler.`) : " Postule vite.";
    const lieu = o.ville ? `, à ${o.ville}` : "";
    const qui = o.organisation ? `${o.organisation} recrute` : ["Première offre", "Nouvelle offre", "Dernière offre"][i];
    return { draw: sceneOffre, S: { o, i, n: offres.length, img: photos[i], logo: logos[i], pays: data.pays },
      dit: `${ordinal[i]}${o.organisation ? propre(o.organisation) + " recrute" : ["Première offre", "nouvelle offre", "dernière offre"][i]} : ${propre(o.titreNet).replace(/[\s!.]+$/, "")}${lieu}.${fin}`,
      ecrit: `${qui} : ${o.titreNet.replace(/[\s!.]+$/, "")}${lieu}.${fin}` };
  }),
  { draw: sceneReflexe, S: { totalTous },
    dit: `Le bon réflexe : ${SITE}. C'est gratuit.`,
    ecrit: `Le bon réflexe : opportafrik.com. C'est gratuit.` },
  { draw: sceneFin, S: { icone },
    dit: `Abonne-toi, et dis-nous en commentaire quel métier tu cherches.`,
    ecrit: `Abonne-toi, et dis-nous en commentaire quel métier tu cherches.` },
];

// Voix Piper siwis (celle de la vidéo Flash info)
writeFileSync(join(TMP, "textes.json"), JSON.stringify(scenes.map((s) => s.dit)));
const durVoix = JSON.parse(execFileSync("python3", [join(ROOT, "src", "voix.py"), VOIX, join(TMP, "textes.json"), TMP], { encoding: "utf8" }).trim().split("\n").pop());
const AVANT = 0.25, APRES = 0.45;
let debut = 0;
scenes.forEach((s, i) => {
  s.debut = debut; s.voix = durVoix[i]; s.duree = +(AVANT + durVoix[i] + APRES).toFixed(2); debut += s.duree;
  // minutage des mots écrits, au prorata de leur longueur
  const mots = s.ecrit.split(/\s+/).filter((m) => m && m !== ":");
  const poids = mots.map((m) => m.replace(/[^\p{L}\p{N}]/gu, "").length + 2.5);
  const tot = poids.reduce((a, b) => a + b, 0); let c = AVANT;
  let g = 0, dansG = 0;
  s.mots = mots.map((m, k) => {
    const dd = s.voix * poids[k] / tot; const r = { mot: m, debut: c, fin: c + dd, groupe: g }; c += dd;
    dansG++; if (dansG >= 4 || /[.,!?…]$/.test(m) && dansG >= 2) { g++; dansG = 0; }
    return r;
  });
});
const TOTAL = debut;
console.log(`Durée : ${TOTAL.toFixed(1)} s`, scenes.map((s) => s.duree));

// Son : voix traitée (claire, posée devant) + SA chanson baissée sous la
// voix (comme la vidéo Flash info) + un souffle à chaque changement d'écran.
const MUSIQUE = process.env.MUSIQUE || join(ROOT, "musique", "chanson-flash-info.m4a");
const ffIn = [], parts = [];
scenes.forEach((s, i) => { ffIn.push("-i", join(TMP, `${i}.wav`)); const ms = Math.round((s.debut + AVANT) * 1000); parts.push(`[${i}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[a${i}]`); });
parts.push(`${scenes.map((_, i) => `[a${i}]`).join("")}amix=inputs=${scenes.length}:normalize=0,apad=whole_dur=${TOTAL.toFixed(2)},highpass=f=90,equalizer=f=3500:t=q:w=1.2:g=3,acompressor=threshold=0.08:ratio=3:attack=5:release=90:makeup=1.6,asplit=2[vo][sc]`);
const sons = ["[vo]"];
let k = scenes.length;
const coupes = scenes.slice(1).map((s) => s.debut);
ffIn.push("-f", "lavfi", "-t", "0.4", "-i", "anoisesrc=c=pink:a=0.6:d=0.4,aformat=channel_layouts=stereo,aresample=44100");
parts.push(`[${k}:a]bandpass=f=1800:width_type=o:w=2.5,afade=t=in:d=0.18,afade=t=out:st=0.18:d=0.22,volume=0.5,asplit=${coupes.length}${coupes.map((_, j) => `[w${j}]`).join("")}`);
coupes.forEach((c, j) => { const ms = Math.max(0, Math.round((c - 0.16) * 1000)); parts.push(`[w${j}]adelay=${ms}|${ms}[wd${j}]`); sons.push(`[wd${j}]`); });
k++;
if (existsSync(MUSIQUE)) {
  ffIn.push("-i", MUSIQUE);
  parts.push(`[${k}:a]aresample=44100,aformat=channel_layouts=stereo,atrim=0:${TOTAL.toFixed(2)},apad=whole_dur=${TOTAL.toFixed(2)},volume=0.55,afade=t=out:st=${(TOTAL - 1.4).toFixed(2)}:d=1.4[m]`);
  parts.push(`[m][sc]sidechaincompress=threshold=0.015:ratio=8:attack=20:release=400[md]`);
  sons.push("[md]");
} else { console.log(`Musique absente (${MUSIQUE}) : voix seule.`); parts.push("[sc]anullsink"); }
parts.push(`${sons.join("")}amix=inputs=${sons.length}:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100,atrim=0:${TOTAL.toFixed(2)}[aout]`);
const audio = join(TMP, "son.m4a");
execFileSync("ffmpeg", ["-nostdin", "-y", "-loglevel", "error", ...ffIn, "-filter_complex", parts.join(";"), "-map", "[aout]", "-t", TOTAL.toFixed(2), "-c:a", "aac", "-b:a", "160k", audio]);

// Image par image -> ffmpeg
const ff = spawn("ffmpeg", ["-nostdin", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "-",
  "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
  "-c:a", "copy", "-shortest", "-movflags", "+faststart", SORTIE], { stdio: ["pipe", "inherit", "inherit"] });
const canvas = createCanvas(W, H), ctx = canvas.getContext("2d");
const N = Math.ceil(TOTAL * FPS);
const ecrire = (buf) => new Promise((r) => (ff.stdin.write(buf) ? r() : ff.stdin.once("drain", r)));
for (let f = 0; f < N; f++) {
  const T = f / FPS;
  let si = scenes.findIndex((s) => T < s.debut + s.duree); if (si < 0) si = scenes.length - 1;
  const s = scenes[si], t = T - s.debut;
  ctx.globalAlpha = 1; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  fond(ctx, T);
  // entrée de chaque écran : glisse depuis la droite avec un éclair blanc
  const e = si > 0 && t < 0.16 ? 1 - t / 0.16 : 0;
  ctx.save(); ctx.translate(e * 420, 0);
  if (e) { ctx.translate(W / 2, H / 2); ctx.scale(1 + e * 0.12, 1 + e * 0.12); ctx.translate(-W / 2, -H / 2); }
  s.draw(ctx, t, s.duree, s.S); ctx.restore();
  ctx.globalAlpha = 1; ctx.textAlign = "left";
  if (si !== scenes.length - 1) { hud(ctx, T, TICKER, icone); sousTitres(ctx, s.mots, t); }
  if (e) { ctx.fillStyle = `rgba(255,255,255,${0.45 * e})`; ctx.fillRect(0, 0, W, H); }
  // vignette + fine barre de progression en haut
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.4)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = grad(ctx, 0, W); ctx.fillRect(0, 0, W * (T / TOTAL), 10);
  await ecrire(Buffer.from(ctx.getImageData(0, 0, W, H).data.buffer));
  if (f % 150 === 0) process.stdout.write(`${f}/${N} `);
}
ff.stdin.end();
await new Promise((r) => ff.on("close", r));
const ACCROCHE_LEGENDE = {
  recrutements: `📢 Les recrutements en cours ${prep} : ${nb(data.total)} offres ouvertes en ce moment.`,
  urgent: `⏰ ${Prep}, ${ch} offres ferment dans moins de 7 jours. Ne rate pas celles-ci :`,
  debutants: `🧑‍🎓 Pas encore d'expérience ? ${Prep}, ${ch} stages sont ouverts en ce moment.`,
  semaine: `🗓️ Cette semaine ${prep} : ${ch} nouvelles offres. À ne pas rater :`,
  classement: `🏆 Le pays qui recrute le plus en ce moment : ${NOMS[rang[0]?.[0]] ?? ""} (${nb(rang[0]?.[1] ?? 0)} offres). Et ${prep} ?`,
}[THEME];
const legende = `${ACCROCHE_LEGENDE}\n📍 ${ville} : ${offres.length} offres 👇\n${offres.map((o) => `• ${o.titreNet}${o.organisation ? ` (${o.organisation})` : ""}`).join("\n")}\n\n+${data.total} offres ouvertes ${prep}, gratuites, sur opportafrik.com (lien dans la bio).\n💬 Tu cherches quel métier ? Dis-le en commentaire\n\n#emploi${data.pays.slug?.replace(/-/g, "") ?? ""} #${data.pays.slug?.replace(/-/g, "") ?? "afrique"}tiktok #recrutement${ville !== data.pays.nom ? ` #${ville.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}` : ""} #opportafrik`;
writeFileSync(SORTIE.replace(/\.mp4$/, "-legende.txt"), legende);
console.log(`\nVidéo prête : ${SORTIE}\n\n${legende}`);
