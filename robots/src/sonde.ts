import { readFileSync } from 'node:fs';
import * as cheerio from 'cheerio';
import { politeFetch } from './http.ts';

// Outil de diagnostic : lit quelques pages d'offres (robots.txt respecté) et
// affiche seulement les indices utiles (données structurées, champs « entreprise »
// et « date limite ») pour régler les robots.
const urls = readFileSync(new URL('../sonde-urls.txt', import.meta.url), 'utf8').split('\n').map((s) => s.trim()).filter((s) => s.startsWith('http'));
const KEY = /(entreprise|employeur|soci[ée]t[ée]|recruteur|structure|company|organisation|organization|date limite|cl[ôo]ture|expir|deadline|au plus tard|avant le|publi[ée]e? le|closing)/i;
for (const u of urls) {
  console.log(`\n=== ${u}`);
  try {
    const html = await (await politeFetch(u)).text();
    const $ = cheerio.load(html);
    $('script[type="application/ld+json"]').each((_, el) => console.log('LD ' + $(el).text().replace(/\s+/g, ' ').slice(0, 900)));
    console.log('TITLE ' + $('title').text().trim().slice(0, 200));
    console.log('H1 ' + $('h1').first().text().replace(/\s+/g, ' ').trim().slice(0, 200));
    $('meta[property^="og:"], meta[name="description"], meta[property^="article:"]').each((_, el) => console.log(`META ${$(el).attr('property') ?? $(el).attr('name')} = ${($(el).attr('content') ?? '').slice(0, 160)}`));
    $('script, style, noscript, svg').remove();
    // Éléments courts (étiquettes de champs) contenant un mot clé, avec leur classe et le texte suivant.
    let n = 0;
    $('body *').each((_, el) => {
      if (n >= 25) return;
      const own = $(el).clone().children().remove().end().text().replace(/\s+/g, ' ').trim();
      if (own && own.length < 140 && KEY.test(own)) {
        const next = $(el).next().text().replace(/\s+/g, ' ').trim().slice(0, 100);
        const parent = $(el).parent().text().replace(/\s+/g, ' ').trim().slice(0, 160);
        console.log(`KEY <${el.tagName}.${($(el).attr('class') ?? '').slice(0, 40)}> « ${own} » | suivant « ${next} » | parent « ${parent} »`);
        n++;
      }
    });
  } catch (e) {
    console.log(`échec : ${(e as Error).message.slice(0, 120)}`);
  }
}
