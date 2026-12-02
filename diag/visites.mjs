const U=process.env.SUPABASE_URL, K=process.env.SUPABASE_SERVICE_ROLE_KEY;
const H={apikey:K,Authorization:`Bearer ${K}`,'Content-Type':'application/json'};
async function rpc(f,b={}){const r=await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',headers:H,body:JSON.stringify(b)});const t=await r.text();if(!r.ok)return {err:r.status+' '+t.slice(0,200)};return JSON.parse(t)}
const base={p_region:null,p_contract:null,p_remote:false,p_soon:false,p_q:null,p_limit:50};
async function all(country,cat){let out=[];for(let off=0;off<3000;off+=50){const r=await rpc('search_opportunities',{...base,p_country:country,p_category:cat,p_offset:off});if(!Array.isArray(r)){console.log('ERR',JSON.stringify(r));break}out=out.concat(r);if(r.length<50)break}return out}
const P=['ML','CI','SN','BF','GN','NE','TG','BJ'];
for(const cat of ['stage','bourse','concours']){const line=[];for(const c of P){line.push(c+':'+(await all(c,cat)).length)}const a=await all(null,cat);console.log(cat,line.join(' '),'ALL:'+a.length, 'sans pays:'+a.filter(o=>!o.country_code).length)}
const b=await all(null,'bourse');
console.log('KEYS',Object.keys(b[0]||{}).join(','));
for(const o of b.slice(0,80))console.log('B|'+(o.country_code||'--')+'|'+(o.deadline_at||o.deadline||'')+'|'+o.title);
const s=await all(null,'stage');for(const o of s.slice(0,40))console.log('S|'+(o.country_code||'--')+'|'+(o.organization_name||'')+'|'+o.title);
