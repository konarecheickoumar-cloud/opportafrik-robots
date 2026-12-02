const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`};
async function all(q){let out=[],o=0;for(;;){const r=await fetch(`${U}/rest/v1/${q}&limit=1000&offset=${o}`,{headers:H});if(!r.ok){console.log('ERR',q,r.status,(await r.text()).slice(0,200));return out}const j=await r.json();out=out.concat(j);if(j.length<1000)break;o+=1000}return out}
const v=await all('visits?select=day,created_at,source,country,path,visitor&day=gte.2026-11-22&order=id.asc');
const byDay={};
for(const x of v){const d=x.day;(byDay[d]??=[]).push(x)}
const pathKey=p=>{p=(p||'').split('?')[0];const s=p.split('/').filter(Boolean);if(!s.length)return'/';if(['offre','offres','o'].includes(s[0]))return'/offre/*';if(s[0]==='formations'||s[0]==='se-former'||s[0]==='competences')return'/'+s[0]+'/*';return '/'+s.slice(0,2).join('/')};
for(const d of Object.keys(byDay).sort()){const rows=byDay[d];const vis=new Set(rows.map(r=>r.visitor));
 const cnt=(f)=>{const m={};const seen={};for(const r of rows){const k=f(r)||'-';const s=(seen[k]??=new Set());if(!s.has(r.visitor)){s.add(r.visitor);m[k]=(m[k]||0)+1}}return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([k,n])=>k+':'+n).join(' ')};
 const before12=new Set(rows.filter(r=>new Date(r.created_at).getUTCHours()<12).map(r=>r.visitor)).size;
 const perV={};for(const r of rows)perV[r.visitor]=(perV[r.visitor]||0)+1;const heavy=Object.values(perV).filter(n=>n>=40).length;const heavyViews=Object.values(perV).filter(n=>n>=40).reduce((a,b)=>a+b,0);
 const hours=Array(24).fill(0);const hs=Array.from({length:24},()=>new Set());for(const r of rows){const h=new Date(r.created_at).getUTCHours();if(!hs[h].has(r.visitor)){hs[h].add(r.visitor);hours[h]++}}
 console.log(`\n=== ${d} visiteurs=${vis.size} vues=${rows.length} avant12h=${before12} lourds(>=40 vues)=${heavy}/${heavyViews}vues`);
 console.log('heures:',hours.join(','));
 console.log('source:',cnt(r=>r.source));
 console.log('pays:',cnt(r=>r.country));
 console.log('pages:',cnt(r=>pathKey(r.path)));
}
const sp=await all('social_posts?select=created_at,channel,zone,status_code,stage,result&created_at=gte.2026-11-25&order=id.asc');
console.log('\n=== social_posts');for(const s of sp)console.log(s.created_at.slice(0,16),s.channel,s.zone,s.stage||'',s.status_code,(s.result||'').slice(0,90).replace(/\n/g,' '));
const yt=await all('youtube_videos?select=*&order=created_at.desc');console.log('\n=== youtube',JSON.stringify(yt.slice(0,6)).slice(0,1500));
const ps=await all('push_state?select=*');console.log('\n=== push_state',JSON.stringify(ps).slice(0,600));
const ea=await all('email_sends?select=created_at,status&created_at=gte.2026-11-28');const em={};for(const e of ea){const k=e.created_at.slice(0,10)+' '+(e.status||'');em[k]=(em[k]||0)+1}console.log('\n=== email_sends',JSON.stringify(em));
// relance
