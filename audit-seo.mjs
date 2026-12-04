const UA = "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const B = "https://www.opportafrik.com";
const pick = (h, re) => (h.match(re) || [])[1] || "";
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ").trim();
async function get(u) { const t = Date.now(); const r = await fetch(u, { headers: { "user-agent": UA }, redirect: "manual" }); const h = await r.text(); return { r, h, ms: Date.now() - t }; }
async function page(path) {
  const { r, h, ms } = await get(B + path);
  const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { const j = JSON.parse(m[1]); return [].concat(j).map((x) => x["@type"]).join("+"); } catch { return "ERR"; } });
  const body = strip(pick(h, /<main[\s\S]*?>([\s\S]*)<\/main>/) || h);
  const h1s = [...h.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => strip(m[1]));
  const h2s = [...h.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => strip(m[1])).slice(0, 12);
  const links = [...h.matchAll(/<a [^>]*href="(\/[^"]*)"/g)].length;
  console.log(JSON.stringify({ path, st: r.status, loc: r.headers.get("location"), ms, cache: r.headers.get("x-oa-cache") || r.headers.get("cf-cache-status"), xrobots: r.headers.get("x-robots-tag"),
    title: strip(pick(h, /<title>([\s\S]*?)<\/title>/)), desc: pick(h, /<meta name="description" content="([^"]*)"/), robots: pick(h, /<meta name="robots" content="([^"]*)"/),
    canon: pick(h, /<link rel="canonical" href="([^"]*)"/), hreflang: [...h.matchAll(/hreflang="([^"]*)"/g)].map((m) => m[1]).join(","), h1s, h2s, ld, words: body.split(" ").length, links, bytes: h.length,
    lang: pick(h, /<html lang="([^"]*)"/) }));
}
const paths = process.argv.slice(2);
for (const p of paths) { try { await page(p); } catch (e) { console.log(p, "ERR", e.message); } }
// Sitemap
const sm = await (await fetch(B + "/sitemap.xml", { headers: { "user-agent": UA } })).text();
const locs = [...sm.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
const kinds = {}; for (const u of locs) { const p = new URL(u).pathname; const k = p.includes("/offre/") ? "offre" : p.startsWith("/formations") ? "formation" : p.startsWith("/conseils") ? "conseil" : p.split("/").length; kinds[k] = (kinds[k] || 0) + 1; }
console.log("SITEMAP", locs.length, sm.length, JSON.stringify(kinds));
// Échantillon : pages non-offre et offres du plan du site → noindex ? statut ?
const nonOffer = locs.filter((u) => !u.includes("/offre/") && !u.includes("/formations/"));
const offers = locs.filter((u) => u.includes("/offre/"));
const sample = [...nonOffer.filter((_, i) => i % 4 === 0).slice(0, 70), ...offers.filter((_, i) => i % Math.max(1, Math.floor(offers.length / 60)) === 0).slice(0, 60)];
let stats = { ok: 0, noindex: 0, bad: 0 }; const noidx = [];
for (const u of sample) {
  try { const { r, h } = await get(u); const rb = pick(h, /<meta name="robots" content="([^"]*)"/);
    if (r.status !== 200) { stats.bad++; noidx.push(r.status + " " + u); } else if (/noindex/.test(rb)) { stats.noindex++; noidx.push("noindex " + u); } else stats.ok++;
  } catch (e) { stats.bad++; }
}
console.log("SAMPLE", sample.length, JSON.stringify(stats)); for (const x of noidx) console.log("  ", x);
const rob = await (await fetch(B + "/robots.txt")).text(); console.log("ROBOTS\n" + rob.slice(0, 1500));
