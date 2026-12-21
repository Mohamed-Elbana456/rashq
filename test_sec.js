const fs=require('fs');
const U='https://tloqprbivxylifmpnwgb.supabase.co';
const PUB='sb_publishable_zGmgIHps4QY5XRwxIBPyJA_olUG7_tZ';
const SEC=fs.readFileSync('/tmp/secret.key','utf8').trim();
const H=(t)=>({apikey:PUB,'Content-Type':'application/json',Authorization:'Bearer '+(t||PUB)});
const HA={apikey:SEC,'Content-Type':'application/json',Authorization:'Bearer '+SEC};
async function j(p,o){const r=await fetch(U+p,o);const t=await r.text();let b;try{b=JSON.parse(t)}catch(e){b=t}return {s:r.status,b:b};}
const log=(k,v)=>console.log(k+':',typeof v==='string'?v:JSON.stringify(v));
(async()=>{
 const code=fs.readFileSync('/tmp/claim_test_code.txt','utf8').trim();
 // 1) attacker signs up with an owner email
 const email='real.sex.mode@gmail.com';
 let su=await j('/auth/v1/signup',{method:'POST',headers:H(),body:JSON.stringify({email,password:'Hacker12345!',data:{full_name:'attacker'}})});
 log('signup_with_owner_email',su.s+(su.b.access_token?' (session)':''));
 const at=su.b.access_token;
 if(!at){log('cannot_continue','no token');return;}
 const me=JSON.parse(Buffer.from(at.split('.')[1],'base64').toString());
 log('attacker_user_id',me.sub);
 let prof=await j('/rest/v1/profiles?select=role,email&id=eq.'+me.sub,{headers:H(at)});
 log('attacker_profile_role',JSON.stringify(prof.b));
 // 2) attacker tries owner actions
 let l=await j('/rest/v1/rpc/admin_list_owners',{method:'POST',headers:H(at),body:'{}'});
 log('attacker_admin_list_owners',l.s+' '+(l.b.message||''));
 let ao=await j('/rest/v1/rpc/admin_add_owner',{method:'POST',headers:H(at),body:JSON.stringify({p_email:'x@y.com'})});
 log('attacker_admin_add_owner',ao.s+' '+(ao.b.message||''));
 let ap=await j('/rest/v1/rpc/approve_deposit',{method:'POST',headers:H(at),body:JSON.stringify({p_deposit_id:'00000000-0000-0000-0000-000000000000'})});
 log('attacker_approve_deposit',ap.s+' '+(ap.b.message||''));
 let isow=await j('/rest/v1/rpc/is_owner',{method:'POST',headers:H(at),body:'{}'});
 log('attacker_is_owner',isow.s+' '+JSON.stringify(isow.b));
 // 3) claim with a WRONG code
 let bad=await j('/rest/v1/rpc/claim_owner',{method:'POST',headers:H(at),body:JSON.stringify({p_code:'WRONGCODE1'})});
 log('wrong_claim_code',bad.s+' '+(bad.b.message||''));
 // 4) claim with the real one-time code
 let good=await j('/rest/v1/rpc/claim_owner',{method:'POST',headers:H(at),body:JSON.stringify({p_code:code})});
 log('valid_claim_code',good.s+' '+JSON.stringify(good.b));
 let prof2=await j('/rest/v1/profiles?select=role&id=eq.'+me.sub,{headers:H(at)});
 log('role_after_claim',JSON.stringify(prof2.b));
 let l2=await j('/rest/v1/rpc/admin_list_owners',{method:'POST',headers:H(at),body:'{}'});
 log('owners_after_claim',JSON.stringify(l2.b));
 // 5) code is single-use
 let reuse=await j('/rest/v1/rpc/claim_owner',{method:'POST',headers:H(at),body:JSON.stringify({p_code:code})});
 log('reuse_same_code',reuse.s+' '+(reuse.b.message||''));
 fs.writeFileSync('/tmp/attacker_id.txt', me.sub);
})().catch(e=>console.error('FATAL',e.message));
