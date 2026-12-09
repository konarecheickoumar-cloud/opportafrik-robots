const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});return r.status+' '+(await r.text())}
console.log(new Date().toISOString());
const d0=new Date('2026-11-20');
for(let d=new Date(d0); d<=new Date('2026-12-09'); d.setDate(d.getDate()+1)){const s=d.toISOString().slice(0,10);console.log('\n=== origin',s,(await rpc('admin_visits_origin',{p_from:s,p_to:s})).slice(0,1500));}
console.log('\n=== social',(await rpc('admin_social_status')).slice(0,12000));
console.log('\n=== tiktok',(await rpc('admin_tiktok_status')).slice(0,6000));
