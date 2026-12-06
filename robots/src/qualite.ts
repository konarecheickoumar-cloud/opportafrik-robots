import { createClient } from '@supabase/supabase-js';
import { config } from './config.ts';

// Mesure de qualité des offres visibles : combien n'ont pas d'employeur
// (offres d'emploi seulement) ou pas de date limite, par source.
// Lecture seule : rien n'est modifié. N'affiche que des chiffres et des liens
// d'offres publiques (les journaux du dépôt public sont visibles de tous).
//   npm run qualite

const JOB = new Set(['emploi', 'stage', 'ong-international', 'volontariat']);

async function main() {
  const db = createClient(config.supabaseUrl, config.supabaseServiceKey, { auth: { persistSession: false } });
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const now = new Date().toISOString();
  type Row = { id: string; category: string; organization_name: string | null; deadline_at: string | null; published_at: string | null; created_at: string; apply_url: string | null; opportunity_links: { source_id: number | null; url: string }[] };
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('opportunities')
      .select('id, category, organization_name, deadline_at, published_at, created_at, apply_url, opportunity_links(source_id, url)')
      .eq('status', 'publiee')
      .or(`deadline_at.gte.${now},and(deadline_at.is.null,published_at.gte.${since})`)
      .order('id').range(from, from + 999);
    if (error) throw error;
    rows.push(...(data as Row[]));
    if (!data || data.length < 1000) break;
  }
  const { data: srcs } = await db.from('sources').select('id, name, is_active');
  const name = new Map((srcs ?? []).map((s) => [s.id as number, `${s.name}${s.is_active ? '' : ' (arrêtée)'}`]));

  type Stat = { total: number; jobs: number; noOrg: number; noDl: number; exOrg: string[]; exDl: string[] };
  const by = new Map<string, Stat>();
  const all: Stat = { total: 0, jobs: 0, noOrg: 0, noDl: 0, exOrg: [], exDl: [] };
  for (const r of rows) {
    const sid = r.opportunity_links[0]?.source_id ?? null;
    const key = sid == null ? 'Sans source (ajout manuel)' : name.get(sid) ?? `source ${sid}`;
    const s = by.get(key) ?? { total: 0, jobs: 0, noOrg: 0, noDl: 0, exOrg: [], exDl: [] };
    by.set(key, s);
    const url = r.opportunity_links[0]?.url ?? r.apply_url ?? '';
    for (const x of [s, all]) {
      x.total++;
      if (JOB.has(r.category)) {
        x.jobs++;
        if (!r.organization_name?.trim()) { x.noOrg++; if (x !== all && x.exOrg.length < 3) x.exOrg.push(url); }
      }
      if (!r.deadline_at) { x.noDl++; if (x !== all && x.exDl.length < 2) x.exDl.push(url); }
    }
  }
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)} %` : '-');
  console.log(`OFFRES VISIBLES : ${all.total}`);
  console.log(`Offres d'emploi sans employeur : ${all.noOrg}/${all.jobs} (${pct(all.noOrg, all.jobs)})`);
  console.log(`Offres sans date limite : ${all.noDl}/${all.total} (${pct(all.noDl, all.total)})`);
  console.log('\nPAR SOURCE (total | emplois sans employeur | sans date limite)');
  for (const [k, s] of [...by].sort((a, b) => (b[1].noOrg + b[1].noDl) - (a[1].noOrg + a[1].noDl))) {
    console.log(`- ${k} : ${s.total} | ${s.noOrg}/${s.jobs} | ${s.noDl}/${s.total}`);
    for (const u of s.exOrg) console.log(`    sans employeur : ${u}`);
    for (const u of s.exDl) console.log(`    sans date : ${u}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
