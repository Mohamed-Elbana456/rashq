const fs=require('fs');
const U='https://tloqprbivxylifmpnwgb.supabase.co';
const PUB='sb_publishable_zGmgIHps4QY5XRwxIBPyJA_olUG7_tZ';
const SEC=fs.readFileSync('/tmp/secret.key','utf8').trim();
const H=(t)=>({apikey:PUB,'Content-Type':'application/json',Authorization:'Bearer '+(t||PUB)});
const HA={apikey:SEC,'Content-Type':'application/json',Authorization:'Bearer '+SEC};
async function j(p,o){const r=await fetch(U+p,o);const t=await r.text();let b;try{b=JSON.parse(t)}catch(e){b=t}return {s:r.status,b};}
const log=(k,v)=>console.log(k+':',typeof v==='string'?v:JSON.stringify(v));
async function login(e,p){const r=await j('/auth/v1/token?grant_type=password',{method:'POST',headers:H(),body:JSON.stringify({email:e,password:p})});return r.b.access_token;}
(async()=>{
 const ct=await login('rashq.ui.tester@mailinator.com','Test12345!');
 const ot=await login('rashq.owner@mailinator.com','Owner12345!');
 log('customer_login',!!ct); log('owner_login',!!ot);
 if(!ct||!ot) process.exit(1);
 // 1. owner creates coupon
 let c=await j('/rest/v1/coupons',{method:'POST',headers:Object.assign({Prefer:'return=representation'},H(ot)),body:JSON.stringify({code:'TEST25',percent:25,is_active:true})});
 log('create_coupon',c.s+' '+JSON.stringify(c.b).slice(0,90));
 // 2. customer validates
 let v=await j('/rest/v1/rpc/validate_coupon',{method:'POST',headers:H(ct),body:JSON.stringify({p_code:'test25'})});
 log('validate_coupon',v.s+' '+JSON.stringify(v.b));
 // 3. customer sees coupons? (should be blocked by RLS -> empty)
 let cl=await j('/rest/v1/coupons?select=code',{headers:H(ct)});
 log('customer_coupons_visible',JSON.stringify(cl.b));
 // 4. place order with coupon
 const svc=(await j('/rest/v1/services?select=id,name_ar,price_per_1000,min_qty&limit=1',{headers:H(ct)})).b[0];
 let o=await j('/rest/v1/rpc/place_order',{method:'POST',headers:H(ct),body:JSON.stringify({p_service_id:svc.id,p_link:'https://tiktok.com/@coupontest',p_quantity:1000,p_coupon:'TEST25'})});
 log('order_with_coupon',o.s+' '+JSON.stringify(o.b));
 // 5. duplicate link same service
 let d=await j('/rest/v1/rpc/place_order',{method:'POST',headers:H(ct),body:JSON.stringify({p_service_id:svc.id,p_link:'https://tiktok.com/@coupontest',p_quantity:1000})});
 log('duplicate_blocked',d.s+' '+(d.b.message||''));
 // 6. daily limit: set limit to 1 then try another order
 await j('/rest/v1/site_settings?id=eq.1',{method:'PATCH',headers:H(ot),body:JSON.stringify({max_orders_per_day:1})});
 let l=await j('/rest/v1/rpc/place_order',{method:'POST',headers:H(ct),body:JSON.stringify({p_service_id:svc.id,p_link:'https://tiktok.com/@otherlink',p_quantity:1000})});
 log('daily_limit_blocked',l.s+' '+(l.b.message||''));
 await j('/rest/v1/site_settings?id=eq.1',{method:'PATCH',headers:H(ot),body:JSON.stringify({max_orders_per_day:20})});
 // 7. owner completes order -> notification
 let ords=await j('/rest/v1/orders?select=id,status,total,discount&order=created_at.desc&limit=1',{headers:H(ot)});
 const oid=ords.b[0].id;
 let st=await j('/rest/v1/rpc/set_order_status',{method:'POST',headers:H(ot),body:JSON.stringify({p_order_id:oid,p_status:'completed'})});
 log('owner_complete',st.s+' '+JSON.stringify(st.b));
 let nt=await j('/rest/v1/notifications?select=title,body,is_read&order=created_at.desc&limit=3',{headers:H(ct)});
 log('customer_notifications',JSON.stringify(nt.b));
 // 8. mark read
 let mr=await j('/rest/v1/rpc/mark_notifications_read',{method:'POST',headers:H(ct),body:JSON.stringify({})});
 log('mark_read',mr.s+' '+JSON.stringify(mr.b));
 let nt2=await j('/rest/v1/notifications?select=is_read&limit=5',{headers:H(ct)});
 log('unread_after',JSON.stringify(nt2.b));
 // 9. referral: create user with ref code
 const prof=await j('/rest/v1/profiles?select=referral_code,balance&id=eq.'+JSON.parse(Buffer.from(ct.split('.')[1],'base64').toString()).sub,{headers:H(ct)});
 const code=prof.b[0].referral_code; const balBefore=prof.b[0].balance;
 log('referral_code',code);
 let nu=await j('/auth/v1/admin/users',{method:'POST',headers:HA,body:JSON.stringify({email:'rashq.ref.'+Date.now()+'@mailinator.com',password:'Test12345!',email_confirm:true,user_metadata:{full_name:'Referred',ref:code}})});
 log('referral_user_created',nu.s);
 let prof2=await j('/rest/v1/profiles?select=balance,referred_by,referral_credited&id=eq.'+JSON.parse(Buffer.from(ct.split('.')[1],'base64').toString()).sub,{headers:H(ct)});
 log('referrer_balance_before_after',balBefore+' -> '+JSON.stringify(prof2.b[0]));
 let rl=await j('/rest/v1/referrals?select=status,amount',{headers:H(ct)});
 log('referrals_rows',JSON.stringify(rl.b));
 // 10. login throttle
 for(let i=0;i<5;i++) await j('/rest/v1/rpc/login_record',{method:'POST',headers:H(),body:JSON.stringify({p_email:'throttle@test.com',p_ok:false})});
 let lc=await j('/rest/v1/rpc/login_check',{method:'POST',headers:H(),body:JSON.stringify({p_email:'throttle@test.com'})});
 log('login_throttle',JSON.stringify(lc.b));
})().catch(e=>console.error('FATAL',e.message));
