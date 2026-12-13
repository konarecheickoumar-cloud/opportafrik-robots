const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});return r.status+' '+(await r.text())}
console.log(new Date().toISOString());
console.log('\n=== open',(await rpc('open_counts')));
console.log('\n=== social',(await rpc('admin_social_status')).slice(0,20000));
