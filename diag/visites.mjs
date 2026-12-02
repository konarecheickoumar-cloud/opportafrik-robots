const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});const t=await r.text();if(!r.ok)return {err:r.status+' '+t.slice(0,200)};return JSON.parse(t)}
console.log('open_counts',JSON.stringify(await rpc('open_counts')));
console.log('categories',JSON.stringify(await rpc('list_categories')).slice(0,1500));
const runs=await rpc('admin_runs',{p_limit:400});
const agg={};if(Array.isArray(runs))for(const r of runs){if(r.started_at<'2026-12-01T12:00')continue;agg[r.source_name]=(agg[r.source_name]||0)+(r.items_new||0)}
let tot=0;for(const [k,v] of Object.entries(agg).sort((a,b)=>b[1]-a[1])){tot+=v;if(v)console.log(v,k)}console.log('TOTAL nouvelles 24h',tot, Array.isArray(runs)?runs.length:JSON.stringify(runs));
const fe=await rpc('job_feed');if(Array.isArray(fe)){console.log('feed',fe.length,Object.keys(fe[0]||{}).join(','));}
