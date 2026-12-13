const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});return r.status+' '+(await r.text())}
console.log(new Date().toISOString());
const days=[];for(let d=new Date('2026-11-22');d<=new Date('2026-12-13');d.setDate(d.getDate()+1))days.push(d.toISOString().slice(0,10));
for(const d of days)console.log('\n=== origin',d,(await rpc('admin_visits_origin',{p_from:d,p_to:d})));
console.log('\n=== range',(await rpc('admin_visits_range',{p_from:'2026-11-15',p_to:'2026-12-13'})));
console.log('\n=== push',(await rpc('push_stats')));
