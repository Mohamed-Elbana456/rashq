const fs=require('fs');
const U='https://tloqprbivxylifmpnwgb.supabase.co';
const PUB='sb_publishable_zGmgIHps4QY5XRwxIBPyJA_olUG7_tZ';
const H=(t)=>({apikey:PUB,'Content-Type':'application/json',Authorization:'Bearer '+(t||PUB)});
async function j(p,o){const r=await fetch(U+p,o);const t=await r.text();let b;try{b=JSON.parse(t)}catch(e){b=t}return {s:r.status,b:b};}
const log=(k,v)=>console.log(k+':',typeof v==='string'?v:JSON.stringify(v));
(async()=>{
 const code=fs.readFileSync('/tmp/claim_test_code.txt','utf8').trim();
 let t=await j('/auth/v1/token?grant_type=password',{method:'POST',headers:H(),body:JSON.stringify({email:'real.sex.mode@gmail.com',password:'Hacker12345!'})});
 const at=t.b.access_token; log('login_as_email_owner',!!at);
 const me=JSON.parse(Buffer.from(at.split('.')[1],'base64').toString());
 let prof=await j('/rest/v1/profiles?select=role&id=eq.'+me.sub,{headers:H(at)});
 log('role_before_claim',JSON.stringify(prof.b));
 let bad=await j('/rest/v1/rpc/claim_owner',{method:'POST',headers:H(at),body:JSON.stringify({p_code:'WRONGCODE1'})});
 log('wrong_code',bad.s+' '+(bad.b.message||''));
 let good=await j('/rest/v1/rpc/claim_owner',{method:'POST',headers:H(at),body:JSON.stringify({p_code:code})});
 log('valid_code',good.s+' '+JSON.stringify(good.b));
 let prof2=await j('/rest/v1/profiles?select=role&id=eq.'+me.sub,{headers:H(at)});
 log('role_after_claim',JSON.stringify(prof2.b));
 let l=await j('/rest/v1/rpc/admin_list_owners',{method:'POST',headers:H(at),body:'{}'});
 log('owners_list',JSON.stringify(l.b));
 let reuse=await j('/rest/v1/rpc/claim_owner',{method:'POST',headers:H(at),body:JSON.stringify({p_code:code})});
 log('code_reuse_blocked',reuse.s+' '+(reuse.b.message||''));
 let isow=await j('/rest/v1/rpc/is_owner',{method:'POST',headers:H(at),body:'{}'});
 log('is_owner_after',isow.s+' '+JSON.stringify(isow.b));
 fs.writeFileSync('/tmp/attacker_id.txt', me.sub);
})().catch(e=>console.error('FATAL',e.message));
