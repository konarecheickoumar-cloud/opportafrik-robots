const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const B = "https://www.opportafrik.com";
const sleep = (ms) => new Promise((z) => setTimeout(z, ms));
const sm = await (await fetch(B + "/sitemap.xml", { headers: { "user-agent": UA } })).text();
const locs = [...sm.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
const offers = locs.filter((u) => u.includes("/offre/"));
const others = locs.filter((u) => !u.includes("/offre/") && !u.includes("/formations/"));
async function probe(u, tag) {
  const t = Date.now(); const r = await fetch(u, { headers: { "user-agent": UA }, redirect: "manual" }); const h = await r.text();
  const hd = (k) => r.headers.get(k) || "-";
  console.log(tag, r.status, Date.now() - t + "ms", "cache=" + hd("x-oa-cache"), "built=" + hd("x-oa-built"), "secours=" + hd("x-oa-secours"), "ray=" + hd("cf-ray"), r.status !== 200 ? JSON.stringify(h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 160)) : "", new URL(u).pathname.slice(0, 70));
  return r.status;
}
const gap = Number(process.env.GAP || 1500);
console.log("== offres, pause", gap);
const pickO = offers.filter((_, i) => i % 97 === 5).slice(0, 25);
for (const u of pickO) { const s = await probe(u, "O"); if (s === 503) { await sleep(3000); await probe(u, "  retry"); } await sleep(gap); }
console.log("== listes");
const pickL = others.filter((_, i) => i % 5 === 2).slice(0, 40);
for (const u of pickL) { const s = await probe(u, "L"); if (s === 503) { await sleep(3000); await probe(u, "  retry"); } await sleep(gap); }
console.log("== mêmes offres une 2e fois (cache ?)");
for (const u of pickO.slice(0, 10)) { await probe(u, "O2"); await sleep(500); }
