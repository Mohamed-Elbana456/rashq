const fs=require('fs');
const U='https://tloqprbivxylifmpnwgb.supabase.co';
const PUB='sb_publishable_zGmgIHps4QY5XRwxIBPyJA_olUG7_tZ';
const SEC=fs.readFileSync('/tmp/secret.key','utf8').trim();
const H=(t)=>({apikey:PUB,'Content-Type':'application/json',Authorization:'Bearer '+(t||PUB)});
const HA={apikey:SEC,'Content-Type':'application/json',Authorization:'Bearer '+SEC};
async function j(p,o){const r=await fetch(U+p,o);const t=await r.text();let b;try{b=JSON.parse(t)}catch(e){b=t}return {s:r.status,b:b};}
const log=(k,v)=>console.log(k+':',typeof v==='string'?v:JSON.stringify(v));
(async()=>{
 // create account for his gmail
 let c=await j('/auth/v1/admin/users',{method:'POST',headers:HA,body:JSON.stringify({email:'mohamedelbana100500@gmail.com',password:'Owner12345!',email_confirm:true})});
 log('create_second_owner_account',c.s);
 let t=await j('/auth/v1/token?grant_type=password',{method:'POST',headers:H(),body:JSON.stringify({email:'mohamedelbana100500@gmail.com',password:'Owner12345!'})});
 const ot=t.b.access_token; log('second_owner_login',!!ot);
 const me=JSON.parse(Buffer.from(ot.split('.')[1],'base64').toString());
 log('jwt_email',me.email);
 let p=await j('/rest/v1/profiles?select=role,email&id=eq.'+me.sub,{headers:H(ot)});
 log('profile_role',JSON.stringify(p.b));
 let l=await j('/rest/v1/rpc/admin_list_owners',{method:'POST',headers:H(ot),body:'{}'});
 log('owners_list',JSON.stringify(l.b));
 // add third
 let a=await j('/rest/v1/rpc/admin_add_owner',{method:'POST',headers:H(ot),body:JSON.stringify({p_email:'rashq.tmp.owner@mailinator.com'})});
 log('add_owner',a.s+' '+JSON.stringify(a.b));
 let l2=await j('/rest/v1/rpc/admin_list_owners',{method:'POST',headers:H(ot),body:'{}'});
 log('owners_count_after_add',(l2.b||[]).length);
 // remove third
 let rm=await j('/rest/v1/rpc/admin_remove_owner',{method:'POST',headers:H(ot),body:JSON.stringify({p_email:'rashq.tmp.owner@mailinator.com'})});
 log('remove_owner',rm.s+' '+JSON.stringify(rm.b));
 // remove self
 let rs=await j('/rest/v1/rpc/admin_remove_owner',{method:'POST',headers:H(ot),body:JSON.stringify({p_email:'mohamedelbana100500@gmail.com'})});
 log('remove_self_blocked',rs.s+' '+(rs.b.message||''));
 // non-owner blocked: anon
 let an=await j('/rest/v1/rpc/admin_list_owners',{method:'POST',headers:H(),body:'{}'});
 log('anon_list_blocked',an.s+' '+(an.b.message||''));
 // invalid email
 let ie=await j('/rest/v1/rpc/admin_add_owner',{method:'POST',headers:H(ot),body:JSON.stringify({p_email:'not-an-email'})});
 log('invalid_email_blocked',ie.s+' '+(ie.b.message||''));
 // last owner guard: remove the other one, then attempt to remove the only remaining
 let rm2=await j('/rest/v1/rpc/admin_remove_owner',{method:'POST',headers:H(ot),body:JSON.stringify({p_email:'real.sex.mode@gmail.com'})});
 log('remove_other_owner',rm2.s+' '+JSON.stringify(rm2.b));
 let l3=await j('/rest/v1/rpc/admin_list_owners',{method:'POST',headers:H(ot),body:'{}'});
 log('owners_after_removing_other',JSON.stringify(l3.b));
 // restore
 let back=await j('/rest/v1/rpc/admin_add_owner',{method:'POST',headers:H(ot),body:JSON.stringify({p_email:'real.sex.mode@gmail.com'})});
 log('restore_other_owner',back.s);
 let l4=await j('/rest/v1/rpc/admin_list_owners',{method:'POST',headers:H(ot),body:'{}'});
 log('final_owners',(l4.b||[]).map(x=>x.email).join(' | '));
})().catch(e=>console.error('FATAL',e.message));
