import { createSign } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { config } from './config.ts';

// API d'indexation de Google : après chaque passage des robots, on annonce à
// Google les nouvelles offres (pages JobPosting) pour qu'elles apparaissent vite
// dans Google pour l'emploi. Gratuit : 200 adresses par jour au plus.
// Clé = fichier JSON du compte de service Google Cloud « indexation », collé
// dans le secret GitHub GOOGLE_INDEXING_KEY. Ce compte doit être « Propriétaire »
// du site dans Google Search Console. Sans clé, le script ne fait rien.
//   npm run google            → offres ajoutées ces 3 dernières heures
//   npm run google -- --essai → annonce seulement la page d'accueil (test)

const SITE = 'https://www.opportafrik.com';
const HOURS = 3;
const MAX_PER_RUN = 16; // 12 passages par jour × 16 = 192 < 200

type Key = { client_email: string; private_key: string };
type Row = { slug: string; country_slug: string | null; created_at: string };

function readKey(): Key | null {
  const raw = (process.env.GOOGLE_INDEXING_KEY ?? '').trim();
  if (!raw) return null;
  try {
    const k = JSON.parse(raw) as Key;
    return k.client_email && k.private_key ? k : null;
  } catch {
    console.log('Google : la clé GOOGLE_INDEXING_KEY n\'est pas un JSON valide.');
    return null;
  }
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString('base64url');

async function token(k: Key): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: k.client_email, scope: 'https://www.googleapis.com/auth/indexing',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }));
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(k.private_key).toString('base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }),
  });
  const j = (await res.json()) as { access_token?: string; error_description?: string };
  if (!j.access_token) throw new Error(`jeton refusé : ${j.error_description ?? res.status}`);
  return j.access_token;
}

async function main() {
  const k = readKey();
  if (!k) {
    console.log('Google : pas de clé (secret GOOGLE_INDEXING_KEY), rien à envoyer.');
    return;
  }
  let urls: string[];
  if (process.argv.includes('--essai')) {
    urls = [`${SITE}/`];
  } else {
    if (!config.supabaseUrl || !config.supabaseServiceKey) return;
    const db = createClient(config.supabaseUrl, config.supabaseServiceKey, { auth: { persistSession: false } });
    const { data, error } = await db.rpc('sitemap_offers');
    if (error) throw error;
    const since = Date.now() - HOURS * 3600_000;
    urls = (data as Row[])
      .filter((o) => Date.parse(o.created_at) >= since)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((o) => `${SITE}/${o.country_slug ?? 'afrique'}/offre/${o.slug}`);
    urls = [...new Set(urls)].slice(0, MAX_PER_RUN);
  }
  if (!urls.length) {
    console.log('Google : aucune nouvelle offre.');
    return;
  }
  const t = await token(k);
  let ok = 0;
  for (const url of urls) {
    const res = await fetch('https://indexing.googleapis.com/v3/urlNotifications:publish', {
      method: 'POST',
      headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' },
      body: JSON.stringify({ url, type: 'URL_UPDATED' }),
    });
    if (res.ok) ok++;
    else {
      const txt = (await res.text()).slice(0, 300).replace(/\s+/g, ' ');
      console.log(`Google : refus ${res.status} pour ${url} : ${txt}`);
      if (res.status === 403 || res.status === 429) break; // pas propriétaire, ou quota du jour atteint
    }
  }
  console.log(`Google : ${ok}/${urls.length} offre(s) annoncée(s) à Google.`);
}

main().catch((e) => console.log('Google : envoi impossible', e?.message ?? e));
