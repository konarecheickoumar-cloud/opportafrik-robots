import * as cheerio from 'cheerio';
import { politeFetch } from './http.ts';
import { parseOfferPage, RULES } from './sources/webpage.ts';
// Diagnostic temporaire : où une page Afrique Emplois écrit-elle des dates ?
for (const u of ['https://afriqueemplois.com/sn/post/43853', 'https://afriqueemplois.com/ci/post/43779']) {
  console.log(`\n=== ${u}`);
  const html = await (await politeFetch(u)).text();
  const o = parseOfferPage(html, u, RULES['afriqueemplois.com']);
  const lines = (o?.text ?? '').split('\n');
  lines.forEach((l, i) => { if (/\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2} \w+\.? 20\d\d|limite|expir|cl[ôo]ture/i.test(l)) console.log(`L${i}/${lines.length} ${l.slice(0, 160)}`); });
  const $ = cheerio.load(html);
  console.log('ZONE main=' + $('main').length + ' article=' + $('article').length);
}
