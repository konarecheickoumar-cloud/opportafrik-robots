const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});const t=await r.text();return r.ok?t:('ERR '+r.status+' '+t.slice(0,200))}
for(let d=new Date('2026-11-22');d<=new Date('2026-12-02');d.setUTCDate(d.getUTCDate()+1)){const s=d.toISOString().slice(0,10);console.log('\n=== origin',s,(await rpc('admin_visits_origin',{p_from:s,p_to:s})).slice(0,1800))}
console.log('\n=== range',(await rpc('admin_visits_range',{p_from:'2026-11-15',p_to:'2026-12-02'})).slice(0,3000));
for(const f of ['admin_social_status','admin_youtube_status','push_stats','admin_email_status','admin_overview','admin_tiktok_status'])console.log('\n=== '+f,(await rpc(f)).slice(0,2500));
console.log('\n=== runs',(await rpc('admin_runs',{p_limit:15})).slice(0,3000));
