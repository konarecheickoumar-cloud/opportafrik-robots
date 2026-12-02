const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});return r.status+' '+(await r.text())}
console.log(new Date().toISOString());
console.log('range',(await rpc('admin_visits_range',{p_from:'2026-12-01',p_to:'2026-12-02'})).slice(0,400));
console.log('origin',(await rpc('admin_visits_origin',{p_from:'2026-12-02',p_to:'2026-12-02'})).slice(0,2500));
// test d'enregistrement (n'écrit pas de visite)
console.log('visits()',(await rpc('admin_visits')).slice(0,600));
