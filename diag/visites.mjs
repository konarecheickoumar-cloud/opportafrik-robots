const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});const t=await r.text();if(!r.ok)return {err:r.status+' '+t.slice(0,200)};return JSON.parse(t)}
const P=['ML','CI','SN','BF','GN','NE','TG','BJ'];
const base={p_region:null,p_contract:null,p_remote:false,p_soon:false,p_q:null,p_limit:1000,p_offset:0};
for(const cat of ['concours','bourse','emploi','stage']){
  for(const days of [null,1]){
    const line=[];
    for(const c of [...P,null]){const r=await rpc('search_opportunities',{...base,p_country:c,p_category:cat,...(days?{p_days:days}:{})});line.push((c||'ALL')+':'+(Array.isArray(r)?r.length:JSON.stringify(r)))}
    console.log(cat,days?'nouv24h':'ouvertes',line.join(' '));
  }
}
const ex=await rpc('search_opportunities',{...base,p_country:null,p_category:'concours',p_days:2,p_limit:60});
console.log('\n=== concours récents');if(Array.isArray(ex))for(const o of ex)console.log(JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k])=>['title','country_code','organization_name','deadline','closes_at','slug','city'].includes(k)))));
const eb=await rpc('search_opportunities',{...base,p_country:null,p_category:'bourse',p_days:2,p_limit:40});
console.log('\n=== bourses récentes');if(Array.isArray(eb))for(const o of eb)console.log(JSON.stringify(Object.fromEntries(Object.entries(o).filter(([k])=>['title','country_code','organization_name','deadline','closes_at','slug'].includes(k)))));
if(Array.isArray(ex)&&ex[0])console.log('\nKEYS',Object.keys(ex[0]).join(','));
