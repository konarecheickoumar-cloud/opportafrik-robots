import { createClient } from '@supabase/supabase-js';
import { config } from './config.ts';
import { politeFetch, siteOf } from './http.ts';
import { norm, prepare, summarize } from './enrich.ts';
import { RULES, parseOfferPage } from './sources/webpage.ts';
import { parseWpJobs, parseWpPosts, titleDeadline } from './sources/wordpress.ts';
import type { ContractType, FoundOffer, Source } from './types.ts';

// Rattrapage des offres DÉJÀ en ligne à qui il manque l'employeur (offres d'emploi)
// ou la date limite. On relit l'annonce d'origine (robots.txt respecté, pause entre
// deux pages d'un même site) avec les règles de lecture actuelles des robots, et on
// complète seulement ce qui manque, seulement si l'annonce l'écrit clairement.
// Jamais rien d'inventé ; ce qui est déjà rempli n'est jamais remplacé.
//   npx tsx src/rattrapage.ts --essai   → affiche ce qui serait complété, sans rien écrire
//   npx tsx src/rattrapage.ts           → complète la base

const dryRun = process.argv.includes('--essai');
const JOB = new Set(['emploi', 'stage', 'ong-international', 'volontariat']);
// Sites où l'employeur est volontairement caché (« Une entreprise », « Recruteur
// confidentiel ») et la date déjà lue : inutile de rouvrir leurs pages pour l'employeur.
const ANONYMOUS_SITES = new Set(['senjob.com', 'educarriere.ci']);
// --verifier=afriqueemplois.com : relit aussi les offres de ce site qui ONT une date
// limite, et la corrige si la relecture (règles actuelles) en trouve une autre ou aucune.
const verify = process.argv.find((a) => a.startsWith('--verifier='))?.slice('--verifier='.length);
// Sites à laisser tranquilles pour ce passage (ex. pare-feu qui limite les lectures).
const SKIP_SITES = new Set((process.env.RATTRAPAGE_SANS ?? '').split(',').map((x) => x.trim()).filter(Boolean));
const BUDGET_MS = Number(process.env.RATTRAPAGE_BUDGET_MS ?? 40 * 60_000);

type Row = {
  id: string; title: string; category: string; city: string | null; country_code: string | null;
  contract_type: ContractType; is_remote: boolean; language: string; organization_name: string | null;
  deadline_at: string | null; published_at: string | null; created_at: string;
  opportunity_links: { source_id: number | null; url: string }[];
};
type Src = Source & { is_active: boolean };

// Relit une annonce comme le ferait le robot de sa source.
async function reread(url: string, src: Src): Promise<FoundOffer | undefined> {
  const feed = src.feed_url ?? '';
  if (/\/wp-json\//.test(feed)) {
    const api = new URL(feed);
    const slug = new URL(url).pathname.split('/').filter(Boolean).pop();
    if (!slug) return undefined;
    const posts = /\/wp\/v2\/posts/.test(api.pathname);
    const fields = posts ? 'link,status,date_gmt,title,content,excerpt' : 'link,status,date_gmt,title,content,class_list,meta';
    const res = await politeFetch(`${api.origin}${api.pathname}?slug=${encodeURIComponent(decodeURIComponent(slug))}&_fields=${fields}`, { headers: { Accept: 'application/json' } });
    const data = await res.json();
    let found = (posts ? parseWpPosts(data) : parseWpJobs(data)).filter((o) => o.url.replace(/\/$/, '') === url.replace(/\/$/, ''));
    if (RULES[api.host]?.titleDeadline) found = titleDeadline(found, null);
    return found[0];
  }
  if (src.method === 'html' || src.method === 'sitemap' || src.method === 'rss') {
    const rule = RULES[new URL(url).host];
    return parseOfferPage(await (await politeFetch(url)).text(), url, rule);
  }
  return undefined; // API particulières (Greenhouse, ReliefWeb…) : pas de relecture.
}

async function main() {
  const db = createClient(config.supabaseUrl, config.supabaseServiceKey, { auth: { persistSession: false } });
  const now = new Date().toISOString();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('opportunities')
      .select('id, title, category, city, country_code, contract_type, is_remote, language, organization_name, deadline_at, published_at, created_at, opportunity_links(source_id, url)')
      .eq('status', 'publiee')
      .or(`deadline_at.gte.${now},and(deadline_at.is.null,published_at.gte.${since})`)
      .order('id').range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as Row[]));
    if (!data || data.length < 1000) break;
  }
  const { data: srcData, error: srcErr } = await db.from('sources').select('*');
  if (srcErr) throw srcErr;
  const sources = new Map((srcData as Src[]).map((s) => [s.id!, s]));

  // Offres à compléter, groupées par site (un site après l'autre, plusieurs sites en même temps).
  const bySite = new Map<string, Array<{ row: Row; url: string; src: Src; needOrg: boolean; needDl: boolean; check: boolean }>>();
  for (const row of rows) {
    const link = row.opportunity_links.find((l) => l.source_id != null);
    const src = link ? sources.get(link.source_id!) : undefined;
    if (!link || !src || !src.is_active) continue; // ajout manuel ou source arrêtée : rien à relire
    const site = siteOf(new URL(link.url).host);
    if (SKIP_SITES.has(site)) continue;
    const needOrg = JOB.has(row.category) && !row.organization_name?.trim() && !ANONYMOUS_SITES.has(site);
    const needDl = !row.deadline_at;
    const check = !!verify && site === verify && !!row.deadline_at;
    if (!needOrg && !needDl && !check) continue;
    const list = bySite.get(site) ?? [];
    list.push({ row, url: link.url, src, needOrg, needDl, check });
    bySite.set(site, list);
  }
  const todo = [...bySite.values()].reduce((n, l) => n + l.length, 0);
  console.log(`${rows.length} offres visibles, ${todo} à relire sur ${bySite.size} sites${dryRun ? ' (mode essai : rien ne sera écrit)' : ''}.`);

  const started = Date.now();
  const stats = new Map<string, { read: number; org: number; dl: number; expired: number; failed: number; fixed?: number; mismatch?: number }>();
  const orgIds = new Map<string, number>();
  const orgId = async (name: string): Promise<number | null> => {
    const key = norm(name);
    if (orgIds.has(key)) return orgIds.get(key)!;
    const find = async () => (await db.from('organizations').select('id, name').ilike('name', name.replace(/[%_\\]/g, '\\$&')).limit(1)).data?.[0]?.id as number | undefined;
    let id = await find();
    if (!id) {
      const { data, error } = await db.from('organizations').insert({ name, country_code: null }).select('id').single();
      id = data?.id ?? (error ? await find() : undefined);
    }
    if (id) orgIds.set(key, id);
    return id ?? null;
  };

  const work = async (site: string, list: Array<{ row: Row; url: string; src: Src; needOrg: boolean; needDl: boolean; check: boolean }>) => {
    for (const { row, url, src, needOrg, needDl, check } of list) {
      if (Date.now() - started > BUDGET_MS) return;
      const st = stats.get(src.name) ?? { read: 0, org: 0, dl: 0, expired: 0, failed: 0 };
      stats.set(src.name, st);
      let found: FoundOffer | undefined;
      try {
        found = await reread(url, src);
      } catch (e) {
        st.failed++;
        if (st.failed <= 2) console.log(`  ✗ ${src.name} : ${(e as Error).message.slice(0, 120)}`);
        continue;
      }
      st.read++;
      if (!found) continue;
      // Garde-fou : l'annonce a disparu et le site affiche autre chose (liste d'offres,
      // autre annonce) → les titres ne se ressemblent pas : on ne touche à rien.
      const words = (t: string) => new Set(norm(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 4));
      const mine = words(row.title), theirs = words(found.title);
      const common = [...mine].filter((w) => theirs.has(w)).length;
      if (mine.size && common / mine.size < 0.5) { st.mismatch = (st.mismatch ?? 0) + 1; continue; }
      const ready = prepare(found, src);
      const patch: Record<string, unknown> = {};
      if (needOrg && ready.organization_name) patch.organization_name = ready.organization_name;
      if (needDl && ready.deadline_at) {
        // Garde-fou : une date limite antérieure à la publication est une erreur de lecture.
        const pub = Date.parse(row.published_at ?? row.created_at);
        // Une date à plus de 6 mois de la publication est presque toujours une coquille.
        const dl = Date.parse(ready.deadline_at);
        if (dl >= pub - 2 * 864e5 && dl <= pub + 183 * 864e5) patch.deadline_at = ready.deadline_at;
      }
      if (check && (ready.deadline_at ?? null)?.slice(0, 10) !== row.deadline_at!.slice(0, 10)) {
        // Date lue autrefois dans une autre annonce de la page : on la retire (ou la remplace).
        patch.deadline_at = ready.deadline_at ?? null;
        st.fixed = (st.fixed ?? 0) + 1;
        console.log(`  ~ ${row.title.slice(0, 70)} | date limite ${row.deadline_at!.slice(0, 10)} → ${ready.deadline_at?.slice(0, 10) ?? 'aucune'}`);
      }
      if (!Object.keys(patch).length) continue;
      const org = (patch.organization_name as string | undefined) ?? row.organization_name ?? undefined;
      const deadline = 'deadline_at' in patch ? (patch.deadline_at as string | null) ?? undefined : row.deadline_at ?? undefined;
      patch.summary = summarize({ title: row.title, organization_name: org, city: row.city ?? undefined, category: row.category, contract_type: row.contract_type, deadline_at: deadline, is_remote: row.is_remote, language: row.language });
      patch.updated_at = new Date().toISOString();
      if (patch.organization_name) st.org++;
      if (patch.deadline_at && !check) { st.dl++; if (Date.parse(patch.deadline_at as string) < Date.now()) st.expired++; }
      console.log(`  + ${row.title.slice(0, 70)}${patch.organization_name ? ` | employeur : ${patch.organization_name}` : ''}${patch.deadline_at ? ` | date limite : ${(patch.deadline_at as string).slice(0, 10)}` : ''}`);
      if (dryRun) continue;
      if (patch.organization_name) patch.organization_id = await orgId(patch.organization_name as string);
      const { error } = await db.from('opportunities').update(patch).eq('id', row.id);
      if (error) console.log(`  non enregistrée (${error.message}) : ${url}`);
    }
  };
  const queue = [...bySite.entries()].sort((a, b) => b[1].length - a[1].length);
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) await work(...next);
  }));

  console.log('\nBILAN PAR SOURCE (relues | employeurs ajoutés | dates ajoutées dont déjà passées | échecs)');
  let o = 0, d = 0, x = 0;
  for (const [name, s] of [...stats].sort((a, b) => (b[1].org + b[1].dl) - (a[1].org + a[1].dl))) {
    console.log(`- ${name} : ${s.read} | ${s.org} | ${s.dl} dont ${s.expired} | ${s.failed}${s.fixed ? ` | ${s.fixed} dates corrigées` : ''}${s.mismatch ? ` | ${s.mismatch} pages qui ne sont plus l'annonce` : ''}`);
    o += s.org; d += s.dl; x += s.expired;
  }
  console.log(`\nTOTAL : ${o} employeurs ajoutés, ${d} dates limites ajoutées (dont ${x} déjà passées : ces offres expirées quittent le site).`);
  if (Date.now() - started > BUDGET_MS) console.log('Temps écoulé : le reste sera fait au prochain passage.');
}

main().catch((e) => { console.error(e); process.exit(1); });
