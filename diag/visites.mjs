const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});return r.status+' '+(await r.text())}
console.log(new Date().toISOString());
for(const d of ['2026-12-01','2026-12-02','2026-12-03'])console.log('\n=== origin',d,(await rpc('admin_visits_origin',{p_from:d,p_to:d})));
console.log('\n=== range',(await rpc('admin_visits_range',{p_from:'2026-11-25',p_to:'2026-12-03'})));
console.log('\n=== push',(await rpc('push_stats')));
console.log('\n=== social',(await rpc('admin_social_status')).slice(0,6000));
