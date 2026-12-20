const fs=require('fs');
const U='https://tloqprbivxylifmpnwgb.supabase.co';
const PUB='sb_publishable_zGmgIHps4QY5XRwxIBPyJA_olUG7_tZ';
const H=(t)=>({apikey:PUB,'Content-Type':'application/json',Authorization:'Bearer '+(t||PUB)});
async function j(p,o){const r=await fetch(U+p,o);const t=await r.text();let b;try{b=JSON.parse(t)}catch(e){b=t}return {s:r.status,b:b};}
const log=(k,v)=>console.log(k+':',typeof v==='string'?v:JSON.stringify(v));
async function login(e,p){const r=await j('/auth/v1/token?grant_type=password',{method:'POST',headers:H(),body:JSON.stringify({email:e,password:p})});return r.b.access_token;}
(async()=>{
 const ct=await login('rashq.ui.tester@mailinator.com','Test12345!');
 const ot=await login('rashq.owner@mailinator.com','Owner12345!');
 const me=JSON.parse(Buffer.from(ct.split('.')[1],'base64').toString()).sub;
 let adj=await j('/rest/v1/rpc/admin_adjust_balance',{method:'POST',headers:H(ot),body:JSON.stringify({p_user_id:me,p_amount:300,p_note:'رصيد تجربة'})});
 log('credit_test_account',adj.s+' '+JSON.stringify(adj.b));
 const svc=(await j('/rest/v1/services?select=id,name_ar,price_per_1000,min_qty&limit=1',{headers:H(ct)})).b[0];
 let o=await j('/rest/v1/rpc/place_order',{method:'POST',headers:H(ct),body:JSON.stringify({p_service_id:svc.id,p_link:'https://www.instagram.com/coupon_demo',p_quantity:1000,p_coupon:'TEST25'})});
 log('order_with_coupon_25',o.s+' '+JSON.stringify(o.b));
 let d=await j('/rest/v1/rpc/place_order',{method:'POST',headers:H(ct),body:JSON.stringify({p_service_id:svc.id,p_link:'https://www.instagram.com/coupon_demo',p_quantity:1000})});
 log('duplicate_blocked',d.s+' '+(d.b.message||''));
 let o2=await j('/rest/v1/rpc/place_order',{method:'POST',headers:H(ct),body:JSON.stringify({p_service_id:svc.id,p_link:'https://www.instagram.com/another_demo',p_quantity:500,p_coupon:null})});
 log('second_order',o2.s+' '+JSON.stringify(o2.b));
 await j('/rest/v1/site_settings?id=eq.1',{method:'PATCH',headers:H(ot),body:JSON.stringify({max_orders_per_day:1})});
 let l=await j('/rest/v1/rpc/place_order',{method:'POST',headers:H(ct),body:JSON.stringify({p_service_id:svc.id,p_link:'https://www.instagram.com/third_demo',p_quantity:500})});
 log('daily_limit_blocked',l.s+' '+(l.b.message||''));
 await j('/rest/v1/site_settings?id=eq.1',{method:'PATCH',headers:H(ot),body:JSON.stringify({max_orders_per_day:20})});
 let ords=await j('/rest/v1/orders?select=id,status,total,discount,coupon_code&order=created_at.desc&limit=4',{headers:H(ct)});
 log('my_orders',JSON.stringify(ords.b));
 const pend=ords.b.filter(x=>x.status==='pending');
 if(pend[0]){
   let st=await j('/rest/v1/rpc/set_order_status',{method:'POST',headers:H(ot),body:JSON.stringify({p_order_id:pend[0].id,p_status:'completed'})});
   log('owner_complete',st.s+' '+JSON.stringify(st.b));
 }
 if(pend[1]){
   let rj=await j('/rest/v1/rpc/set_order_status',{method:'POST',headers:H(ot),body:JSON.stringify({p_order_id:pend[1].id,p_status:'rejected',p_note:'اللينك مش صحيح'})});
   log('owner_reject_with_reason',rj.s+' '+JSON.stringify(rj.b));
   let od=await j('/rest/v1/orders?select=status,admin_note&id=eq.'+pend[1].id,{headers:H(ct)});
   log('customer_sees_reason',JSON.stringify(od.b));
 }
 let nt=await j('/rest/v1/notifications?select=title,body,is_read&order=created_at.desc&limit=3',{headers:H(ct)});
 log('notifications',JSON.stringify(nt.b));
 let bal=await j('/rest/v1/profiles?select=balance&id=eq.'+me,{headers:H(ct)});
 log('final_balance',JSON.stringify(bal.b));
})().catch(e=>console.error('FATAL',e.message));
