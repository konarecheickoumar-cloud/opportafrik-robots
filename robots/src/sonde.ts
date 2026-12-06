import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { politeFetch } from './http.ts';

// Outil de diagnostic : enregistre quelques pages d'offres (robots.txt respecté)
// pour étudier où chaque site écrit l'employeur et la date limite.
const urls = readFileSync(new URL('../sonde-urls.txt', import.meta.url), 'utf8').split('\n').map((s) => s.trim()).filter((s) => s.startsWith('http'));
mkdirSync('/tmp/sonde', { recursive: true });
let i = 0;
for (const u of urls) {
  i++;
  try {
    const res = await politeFetch(u);
    writeFileSync(`/tmp/sonde/${String(i).padStart(2, '0')}-${new URL(u).host}.html`, `<!-- ${u} -->\n` + await res.text());
    console.log(`ok ${u}`);
  } catch (e) {
    console.log(`échec ${u} : ${(e as Error).message.slice(0, 120)}`);
  }
}
