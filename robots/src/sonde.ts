import { readFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { politeFetch } from './http.ts';

// Outil de diagnostic : lit quelques pages d'offres (robots.txt respecté) et
// affiche seulement les indices utiles pour régler les robots.
const urls = readFileSync(new URL('../sonde-urls.txt', import.meta.url), 'utf8').split('\n').map((s) => s.trim()).filter((s) => s.startsWith('http'));
const KEY = /(entreprise|employeur|soci[ée]t[ée]|recrut|structure|company|organi[sz]ation|cabinet|date|cl[ôo]ture|expir|deadline|au plus tard|avant le|closing|postulez)/i;
for (const u of urls) {
  console.log(`\n=== ${u}`);
  try {
    const html = await (await politeFetch(u)).text();
    const $ = cheerio.load(html);
    for (const el of $('script[type="application/ld+json"]').toArray()) {
      const t = $(el).text();
      if (/JobPosting/.test(t)) for (const k of ['hiringOrganization', 'validThrough', 'datePosted']) console.log(`LD ${k} = ${t.match(new RegExp(`"${k}"\\s*:\\s*(\\{[^}]*\\}|"[^"]*")`))?.[1]?.slice(0, 200) ?? '-'}`);
    }
    $('img[alt]').each((i, el) => { if (i < 12) console.log(`IMG ${$(el).attr('alt')?.slice(0, 80)} ← ${$(el).attr('src')?.slice(0, 80)}`); });
    $('a[href]').each((_, el) => { const h = $(el).attr('href') ?? ''; if (/recruteur|entreprise|company|employeur|societe/i.test(h)) console.log(`A ${h.slice(0, 100)} « ${$(el).text().replace(/\s+/g, ' ').trim().slice(0, 60)} »`); });
    $('script, style, noscript, svg, nav, header, footer, form').remove();
    $('br, p, li, div, h1, h2, h3, h4, h5, tr, dd, dt, td, span').each((_, el) => { $(el).append('\n'); });
    const lines = ($('main').text() || $('article').text() || $('body').text()).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const out = new Set<string>();
    lines.forEach((l, i) => { if (KEY.test(l) && l.length < 200) out.add(`L${i} ${l}`); });
    console.log([...out].slice(0, 30).join('\n'));
  } catch (e) {
    console.log(`échec : ${(e as Error).message.slice(0, 120)}`);
  }
}
