// Vidéo du jour « avec images » : récupère les vraies offres du jour, le logo
// du recruteur et une image d'illustration du métier (générée, gratuite, sans
// compte, par image.pollinations.ai ; secours : photo libre Openverse).
//   node src/images-donnees.mjs <dossier_sortie>      (PAYS facultatif, sinon pays du jour)
import { loadImage } from "@napi-rs/canvas";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { consigne, metier } from "./metiers.mjs";
import { controle } from "./qualite-image.mjs";

const OUT = process.argv[2] || "sortie-images";
mkdirSync(OUT, { recursive: true });

function supabaseUrl() {
  let v = (process.env.SUPABASE_URL || "").trim().replace(/^["'<]+|["'>]+$/g, "").trim();
  if (/^[a-z0-9]{15,30}$/.test(v)) v = `https://${v}.supabase.co`;
  else if (v && !/^https?:\/\//i.test(v)) v = `https://${v}`;
  try { v = new URL(v).origin; } catch {}
  return v;
}
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };
async function rpc(name, body = {}) {
  const r = await fetch(`${supabaseUrl()}/rest/v1/rpc/${name}`, { method: "POST", headers: H, body: JSON.stringify(body) });
  const t = await r.text(); if (!r.ok) throw new Error(`${name} : ${r.status} ${t.slice(0, 300)}`);
  return JSON.parse(t);
}

// Métier -> image : d'abord la banque d'images vérifiées (video/banque/,
// triées à l'œil : nettes et réalistes), sinon une image générée à la volée,
// contrôlée (pas grise, pas floue, assez grande), sinon aucune image.
const BANQUE = join(dirname(fileURLToPath(import.meta.url)), "..", "banque");
const utilisees = new Set();
function depuisBanque(o, i) {
  if (!existsSync(BANQUE)) return null;
  const [cle] = metier(o);
  const jour = Math.floor(Date.now() / 864e5);
  const toutes = readdirSync(BANQUE).filter((f) => f.startsWith(`${cle}-`) && f.endsWith(".jpg"));
  const genre = (jour + i) % 2 ? "f" : "h";
  const tri = [...toutes.filter((f) => f.startsWith(`${cle}-${genre}-`)), ...toutes.filter((f) => !f.startsWith(`${cle}-${genre}-`))];
  const libres = tri.filter((f) => !utilisees.has(f));
  if (!libres.length) return null;
  const memeGenre = libres.filter((f) => f.startsWith(`${cle}-${genre}-`));
  const liste = memeGenre.length ? memeGenre : libres;
  const f = liste[jour % liste.length];
  utilisees.add(f);
  copyFileSync(join(BANQUE, f), join(OUT, `photo-${i}.jpg`));
  console.log(`Image ${i} : banque ${f}`);
  return { fichier: `photo-${i}.jpg`, source: "banque", banque: f };
}

async function telecharger(url, fichier, min = 8000) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(90_000), headers: { "User-Agent": "opportafrik-video/1.0" } });
      const b = Buffer.from(await r.arrayBuffer());
      if (r.ok && b.length >= min && /image\//.test(r.headers.get("content-type") || "image/")) { writeFileSync(fichier, b); return true; }
      console.log(`  essai ${i + 1} : ${r.status} ${b.length} o`);
    } catch (e) { console.log(`  essai ${i + 1} : ${e.message}`); }
    await new Promise((r) => setTimeout(r, 5000));
  }
  return false;
}

// Pas de photo « au hasard » d'Internet (personnes réelles, droits) : seulement
// des images générées. Limite gratuite : une image à la fois, pause entre deux.
async function image(o, i) {
  const b = depuisBanque(o, i); if (b) return b;
  const [, , desc] = metier(o);
  const prompt = consigne(desc, (Math.floor(Date.now() / 864e5) + i) % 2 === 1);
  const fichier = join(OUT, `photo-${i}.jpg`);
  console.log(`Image ${i} (générée) : ${desc}`);
  for (let essai = 0; essai < 4; essai++) {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1216&height=832&nologo=true&private=true&seed=${27 + i + essai * 100}&model=flux&referrer=opportafrik`;
    if (await telecharger(url, fichier, 20000)) {
      const c = controle(await loadImage(readFileSync(fichier)).catch(() => null));
      console.log(`  contrôle : ${c.bon ? "bonne" : "refusée, " + c.raison}`);
      if (c.bon) { await new Promise((r) => setTimeout(r, 20_000)); return { fichier: `photo-${i}.jpg`, source: "pollinations", prompt }; }
    }
    await new Promise((r) => setTimeout(r, 30_000));
  }
  return null;
}

// Choix des offres : un MÉLANGE de niveaux (demande du propriétaire, 27/11) :
// 1 poste « moyen » très demandé (assistant, comptable, chauffeur, commercial,
// technicien…), 1 poste confirmé (responsable, chargé, ingénieur…) et
// au plus 1 stage. Jamais 3 débutants ou 3 stagiaires.
// Pays : PAYS si donné, sinon le « pays du jour » (rotation de la base).
const data = await rpc("tiktok_video_data", { p_zone: process.env.PAYS || null }); // pays + total
const pays = data.pays.code;
// Thème du jour (09/12/2026) : le même modèle Flash info, mais un angle
// différent selon le jour, pour ne plus publier chaque jour la même vidéo.
// Dimanche classement des 8 pays, lundi/vendredi recrutements en cours,
// mardi/samedi débutants, mercredi « ça ferme bientôt », jeudi « cette semaine ».
const THEMES = ["classement", "recrutements", "debutants", "urgent", "semaine", "recrutements", "debutants"];
let theme = (process.env.THEME || THEMES[new Date().getUTCDay()]).trim();
const depuis = new Date(Date.now() - (theme === "urgent" ? 30 : 10) * 864e5).toISOString(), limite2j = new Date(Date.now() + 2 * 864e5).toISOString();
const q = new URLSearchParams({
  select: "id,title,organization_name,city,category,contract_type,deadline_at,slug,created_at",
  country_code: `eq.${pays}`, status: "eq.publiee", category: "in.(emploi,stage,concours)",
  created_at: `gt.${depuis}`, or: `(deadline_at.is.null,deadline_at.gte.${limite2j})`, order: "created_at.desc", limit: "300",
});
const cands = await (await fetch(`${supabaseUrl()}/rest/v1/opportunities?${q}`, { headers: H })).json();
const dejaR = await fetch(`${supabaseUrl()}/rest/v1/broadcasts?channel=eq.tiktok&select=opportunity_id&limit=5000`, { headers: H });
const deja = new Set(dejaR.ok ? (await dejaR.json()).map((x) => x.opportunity_id) : []);
const sans = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const niveau = (o) => {
  const t = sans(o.title);
  if (o.category === "stage" || /stagiaire|\bstage\b|junior|debutant|apprenti/.test(t)) return "debutant";
  if (/directeur|directrice|\bdg\b|head of|chef de (projet|mission|service|departement)|senior/.test(t)) return "haut";
  if (/responsable|charge|chargee|ingenieur|coordinat|superviseu|specialiste|gestionnaire|analyste|controleur|auditeur|manager|officer|chef /.test(t)) return "confirme";
  if (/assistant|secretaire|comptable|chauffeur|commercia|agent|caissier|caissiere|technicien|vendeu|receptionniste|magasinier|infirmier|enseignant|animat|operat|electricien|conseill|livreur|cuisinier|serveu|hotesse|infographiste|community/.test(t)) return "moyen";
  return o.category === "concours" ? "moyen" : "confirme";
};
const note = (o) => (o.deadline_at ? 2 : 0) + (o.city ? 1 : 0) + (o.organization_name ? 2 : 0);
const pool = cands.filter((o) => !deja.has(o.id) && o.title.length <= 90).map((o, k) => ({ o, k, n: niveau(o) }))
  .sort((a, b) => note(b.o) - note(a.o) || a.k - b.k);
const choix = [];
const libre = (x) => !choix.includes(x) && !choix.some((y) => y.o.organization_name && y.o.organization_name === x.o.organization_name);
const prendre = (n, f = () => true) => { const c = pool.find((x) => x.n === n && f(x) && libre(x)); if (c) choix.push(c); };
const jusqua = (x, j) => x.o.deadline_at && new Date(x.o.deadline_at) <= new Date(Date.now() + j * 864e5);
const nouveau = (x) => new Date(x.o.created_at) > new Date(Date.now() - 7 * 864e5);
if (theme === "urgent") {
  // Offres qui ferment dans 2 à 10 jours, la plus proche d'abord.
  const urg = pool.filter((x) => jusqua(x, 10)).sort((a, b) => new Date(a.o.deadline_at) - new Date(b.o.deadline_at));
  for (const n of ["moyen", "confirme", "debutant"]) { const c = urg.find((x) => x.n === n && libre(x)); if (c) choix.push(c); }
  for (const c of urg) if (choix.length < 3 && libre(c)) choix.push(c);
  if (choix.length < 2) { choix.length = 0; theme = "recrutements"; }
} else if (theme === "debutants") {
  prendre("debutant"); prendre("moyen"); prendre("debutant");
  if (!choix.some((c) => c.n === "debutant")) { choix.length = 0; theme = "recrutements"; }
} else if (theme === "semaine") {
  // Employeurs connus (avec nom) publiés ces 7 derniers jours.
  prendre("moyen", nouveau); prendre("confirme", nouveau); prendre("debutant", nouveau);
}
if (!choix.length || theme === "recrutements" || theme === "classement") { choix.length = 0; prendre("moyen"); prendre("confirme"); prendre("debutant"); }
for (const n of ["moyen", "confirme", "haut", "debutant"]) if (choix.length < 3) prendre(n);
data.theme = theme;
console.log(`Thème du jour : ${theme}`);
console.log("Niveaux choisis : " + choix.map((c) => c.n).join(", "));
data.offres = choix.map(({ o }) => ({ id: o.id, title: o.title, organisation: o.organization_name?.trim() || null, ville: o.city, categorie: o.category, contrat: o.contract_type, limite: o.deadline_at, slug: o.slug, niveau: niveau(o) }));
console.log(`${data.pays.nom} : ${data.total} offres ouvertes, ${cands.length} récentes, ${data.offres.length} choisies`);
const ids = data.offres.map((o) => o.id).join(",");
let extra = [];
if (ids) {
  const r = await fetch(`${supabaseUrl()}/rest/v1/opportunities?id=in.(${ids})&select=id,summary,organization:organizations(name,logo_url)`, { headers: H });
  extra = r.ok ? await r.json() : [];
}
for (const [i, o] of data.offres.entries()) {
  const e = extra.find((x) => x.id === o.id);
  o.resume = e?.summary?.slice(0, 400) ?? null;
  o.logo = null;
  if (e?.organization?.logo_url) {
    const ext = (e.organization.logo_url.match(/\.(png|jpe?g|webp|svg)(\?|$)/i)?.[1] ?? "png").toLowerCase();
    if (await telecharger(e.organization.logo_url, join(OUT, `logo-${i}.${ext}`), 300)) o.logo = `logo-${i}.${ext}`;
  }
  o.photo = await image(o, i);
}
// Chiffres par pays pour le bandeau « À LA UNE » (offres publiées encore ouvertes).
data.parPays = {};
const maintenant = new Date().toISOString();
for (const c of ["ML", "CI", "SN", "BF", "GN", "NE", "TG", "BJ"]) {
  try {
    const q2 = new URLSearchParams({ select: "id", country_code: `eq.${c}`, status: "eq.publiee", or: `(deadline_at.is.null,deadline_at.gte.${maintenant})`, limit: "1" });
    const r = await fetch(`${supabaseUrl()}/rest/v1/opportunities?${q2}`, { headers: { ...H, Prefer: "count=exact" } });
    const n = Number((r.headers.get("content-range") || "").split("/")[1]);
    if (r.ok && n > 0) data.parPays[c] = n;
  } catch {}
}
console.log("Par pays :", JSON.stringify(data.parPays));
// Chiffre du thème (vraies données, jamais inventé).
async function compte(params) {
  try {
    const r = await fetch(`${supabaseUrl()}/rest/v1/opportunities?${new URLSearchParams({ select: "id", country_code: `eq.${pays}`, status: "eq.publiee", limit: "1", ...params })}`, { headers: { ...H, Prefer: "count=exact" } });
    const n = Number((r.headers.get("content-range") || "").split("/")[1]);
    return r.ok && n > 0 ? n : null;
  } catch { return null; }
}
const dans7j = new Date(Date.now() + 7 * 864e5).toISOString();
if (theme === "urgent") data.chiffre = await compte({ and: `(deadline_at.gte.${maintenant},deadline_at.lte.${dans7j})` });
if (theme === "debutants") data.chiffre = await compte({ category: "eq.stage", or: `(deadline_at.is.null,deadline_at.gte.${maintenant})` });
if (theme === "semaine") data.chiffre = await compte({ created_at: `gt.${new Date(Date.now() - 7 * 864e5).toISOString()}` });
console.log(`Chiffre du thème : ${data.chiffre ?? "-"}`);
writeFileSync(join(OUT, "offres.json"), JSON.stringify(data, null, 2));
console.log(JSON.stringify(data, null, 2));
