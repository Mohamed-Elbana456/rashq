-- ============================================================
--  Rashq v2 — كوبونات، إحالات، إشعارات، تقييمات، أسئلة، حماية من الإساءة
--  شغّل الملف ده بعد schema.sql (آمن يتشغل أكتر من مرة)
-- ============================================================

-- ---------- إعدادات جديدة ----------
alter table public.site_settings add column if not exists referral_reward numeric(12,2) not null default 10;
alter table public.site_settings add column if not exists referral_after_deposit boolean not null default false;
alter table public.site_settings add column if not exists max_orders_per_day int not null default 20;
alter table public.site_settings add column if not exists show_reviews boolean not null default true;

-- ---------- أعمدة جديدة ----------
alter table public.profiles add column if not exists referral_code text;
alter table public.profiles add column if not exists referred_by uuid;
alter table public.profiles add column if not exists referral_credited boolean not null default false;
create unique index if not exists profiles_ref_code_idx on public.profiles(referral_code);

alter table public.orders add column if not exists discount numeric(12,2) not null default 0;
alter table public.orders add column if not exists coupon_code text;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending','processing','completed','canceled','rejected'));

-- ---------- كوبونات ----------
create table if not exists public.coupons (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  percent     int not null check (percent between 1 and 100),
  max_uses    int,
  uses        int not null default 0,
  is_active   boolean not null default true,
  expires_at  timestamptz,
  created_at  timestamptz not null default now()
);
alter table public.coupons enable row level security;

-- ---------- إشعارات ----------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  title      text not null,
  body       text,
  kind       text not null default 'info',
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create index if not exists notif_user_idx on public.notifications(user_id, created_at desc);

-- ---------- تقييمات ----------
create table if not exists public.reviews (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  rating       int not null default 5 check (rating between 1 and 5),
  body         text not null,
  is_published boolean not null default true,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);
alter table public.reviews enable row level security;

-- ---------- أسئلة شائعة ----------
create table if not exists public.faq_items (
  id         uuid primary key default gen_random_uuid(),
  question   text not null,
  answer     text not null,
  sort_order int not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.faq_items enable row level security;

-- ---------- إحالات ----------
create table if not exists public.referrals (
  id           uuid primary key default gen_random_uuid(),
  referrer_id  uuid not null references auth.users(id) on delete cascade,
  referred_id  uuid not null unique references auth.users(id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending','credited')),
  amount       numeric(12,2) not null default 0,
  created_at   timestamptz not null default now(),
  credited_at  timestamptz
);
alter table public.referrals enable row level security;

-- ============================================================
--  دالة انشاء الملف الشخصي (نسخة v2: كود إحالة + ربط الإحالة)
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_code text;
  v_ref text;
  v_referrer uuid;
  v_reward numeric(12,2);
  v_after_deposit boolean;
begin
  -- كود إحالة فريد
  loop
    v_code := 'R' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,7));
    exit when not exists (select 1 from public.profiles p where p.referral_code = v_code);
  end loop;

  insert into public.profiles (id, email, full_name, role, referral_code)
  values (
    new.id, new.email,
    nullif(coalesce(new.raw_user_meta_data->>'full_name',''),''),
    case when exists (select 1 from public.owner_allowlist a where lower(a.email)=lower(coalesce(new.email,'')))
         then 'owner' else 'customer' end,
    v_code
  )
  on conflict (id) do nothing;

  -- ربط الإحالة لو جاي بكود
  v_ref := upper(nullif(btrim(coalesce(new.raw_user_meta_data->>'ref','')),''));
  if v_ref is not null then
    select p.id into v_referrer from public.profiles p
      where upper(p.referral_code) = v_ref and p.id <> new.id limit 1;
    if v_referrer is not null then
      select coalesce(referral_reward,0), coalesce(referral_after_deposit,false)
        into v_reward, v_after_deposit from public.site_settings where id = 1;
      insert into public.referrals (referrer_id, referred_id, amount, status)
      values (v_referrer, new.id, coalesce(v_reward,0), case when v_after_deposit then 'pending' else 'credited' end)
      on conflict (referred_id) do nothing;
      update public.profiles set referred_by = v_referrer where id = new.id;

      if not coalesce(v_after_deposit,false) and coalesce(v_reward,0) > 0 then
        update public.profiles set balance = balance + v_reward, referral_credited = true where id = v_referrer;
        update public.profiles set balance = balance + v_reward where id = new.id;
        insert into public.notifications (user_id, title, body, kind)
        values (v_referrer, 'مكافأة إحالة 🎁', 'حد سجّل بكودك، اتضاف ' || v_reward || ' لرصيدك.', 'referral');
        insert into public.notifications (user_id, title, body, kind)
        values (new.id, 'مكافأة ترحيب 🎁', 'اتضاف ' || v_reward || ' لرصيدك بسبب كود الإحالة.', 'referral');
        insert into public.transactions (user_id, kind, amount, balance_after, note)
        select v_referrer, 'adjust', v_reward, balance, 'مكافأة إحالة' from public.profiles where id = v_referrer;
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- ============================================================
--  كوبون: تحقق للعرض + الاستخدام الفعلي جوه place_order
-- ============================================================
create or replace function public.validate_coupon(p_code text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_c public.coupons%rowtype;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_c from public.coupons where upper(code) = upper(btrim(coalesce(p_code,'')));
  if not found then raise exception 'COUPON_NOT_FOUND'; end if;
  if not v_c.is_active then raise exception 'COUPON_INACTIVE'; end if;
  if v_c.expires_at is not null and v_c.expires_at < now() then raise exception 'COUPON_EXPIRED'; end if;
  if v_c.max_uses is not null and v_c.uses >= v_c.max_uses then raise exception 'COUPON_USED_UP'; end if;
  return jsonb_build_object('code', v_c.code, 'percent', v_c.percent);
end;
$$;

-- ============================================================
--  place_order v2: كوبون + حماية من الإساءة
-- ============================================================
create or replace function public.place_order(
  p_service_id uuid,
  p_link       text,
  p_quantity   int,
  p_note       text default null,
  p_coupon     text default null
)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_svc public.services%rowtype;
  v_prof public.profiles%rowtype;
  v_total numeric(12,2);
  v_disc numeric(12,2) := 0;
  v_new numeric(12,2);
  v_order uuid;
  v_plat text;
  v_c public.coupons%rowtype;
  v_code text := null;
  v_day_count int;
  v_limit int;
  v_dup int;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_link is null or length(btrim(p_link)) < 4 then raise exception 'INVALID_LINK'; end if;

  select * into v_svc from public.services where id = p_service_id and is_active = true;
  if not found then raise exception 'SERVICE_UNAVAILABLE'; end if;
  if p_quantity is null or p_quantity < v_svc.min_qty or p_quantity > v_svc.max_qty then
    raise exception 'INVALID_QUANTITY';
  end if;

  select * into v_prof from public.profiles where id = v_uid for update;
  if not found then raise exception 'NO_PROFILE'; end if;
  if v_prof.is_blocked then raise exception 'ACCOUNT_BLOCKED'; end if;

  -- حماية: نفس اللينك لنفس الخدمة
  select count(*) into v_dup from public.orders
   where user_id = v_uid and service_id = v_svc.id
     and lower(btrim(link)) = lower(btrim(p_link))
     and status in ('pending','processing','completed');
  if v_dup > 0 then raise exception 'DUPLICATE_ORDER'; end if;

  -- حماية: حد أقصى للطلبات في اليوم
  select coalesce(max_orders_per_day, 0) into v_limit from public.site_settings where id = 1;
  if coalesce(v_limit,0) > 0 then
    select count(*) into v_day_count from public.orders
     where user_id = v_uid and created_at > now() - interval '24 hours';
    if v_day_count >= v_limit then raise exception 'DAILY_LIMIT'; end if;
  end if;

  v_total := round(v_svc.price_per_1000 * p_quantity / 1000.0, 2);

  if p_coupon is not null and length(btrim(p_coupon)) > 0 then
    select * into v_c from public.coupons where upper(code) = upper(btrim(p_coupon)) for update;
    if not found then raise exception 'COUPON_NOT_FOUND'; end if;
    if not v_c.is_active then raise exception 'COUPON_INACTIVE'; end if;
    if v_c.expires_at is not null and v_c.expires_at < now() then raise exception 'COUPON_EXPIRED'; end if;
    if v_c.max_uses is not null and v_c.uses >= v_c.max_uses then raise exception 'COUPON_USED_UP'; end if;
    v_disc := round(v_total * v_c.percent / 100.0, 2);
    v_code := v_c.code;
    update public.coupons set uses = uses + 1 where id = v_c.id;
  end if;

  v_total := v_total - v_disc;
  if v_total < 0.01 then raise exception 'INVALID_QUANTITY'; end if;
  if v_prof.balance < v_total then raise exception 'INSUFFICIENT_BALANCE'; end if;

  select name_ar into v_plat from public.platforms where id = v_svc.platform_id;

  update public.profiles set balance = balance - v_total where id = v_uid returning balance into v_new;

  insert into public.orders (user_id, service_id, platform_name, service_name, link, quantity,
                             price_per_1000, total, discount, coupon_code, user_note)
  values (v_uid, v_svc.id, v_plat, v_svc.name_ar, btrim(p_link), p_quantity,
          v_svc.price_per_1000, v_total, v_disc, v_code, nullif(btrim(coalesce(p_note,'')),''))
  returning id into v_order;

  insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
  values (v_uid, 'order', -v_total, v_new, v_order, 'طلب جديد');

  return jsonb_build_object('order_id', v_order, 'total', v_total, 'discount', v_disc, 'balance', v_new);
end;
$$;

-- ============================================================
--  حالات الطلب + إشعارات (v2)
-- ============================================================
create or replace function public.set_order_status(p_order_id uuid, p_status text, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_ord public.orders%rowtype;
  v_new numeric(12,2);
  v_title text;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if p_status not in ('pending','processing','completed','canceled','rejected') then raise exception 'INVALID_STATUS'; end if;

  select * into v_ord from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_ord.status = p_status then
    return jsonb_build_object('order_id', p_order_id, 'status', p_status, 'refunded', false);
  end if;
  if v_ord.status = 'canceled' then raise exception 'ALREADY_CANCELED'; end if;

  update public.orders
     set status = p_status, updated_at = now(),
         admin_note = coalesce(nullif(btrim(coalesce(p_note,'')),''), admin_note)
   where id = p_order_id;

  if p_status in ('canceled','rejected') then
    update public.profiles set balance = balance + v_ord.total
     where id = v_ord.user_id returning balance into v_new;
    insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
    values (v_ord.user_id, 'refund', v_ord.total, v_new, v_ord.id,
            case when p_status = 'rejected' then 'استرجاع طلب مرفوض' else 'استرجاع طلب ملغي' end);
  end if;

  v_title := case p_status
    when 'processing' then 'طلبك بدأ التنفيذ ⚙️'
    when 'completed'  then 'طلبك اكتمل ✅'
    when 'canceled'   then 'طلبك اتلغى'
    when 'rejected'   then 'طلبك اترفض'
    else 'تحديث على طلبك' end;

  insert into public.notifications (user_id, title, body, kind)
  values (v_ord.user_id, v_title,
    coalesce(v_ord.service_name,'') || ' — ' || coalesce(v_ord.quantity::text,'') || ' — ' ||
    coalesce(nullif(btrim(coalesce(p_note,'')),''), 'تابع التفاصيل من «طلباتي».'),
    'order');

  return jsonb_build_object('order_id', p_order_id, 'status', p_status,
    'refunded', p_status in ('canceled','rejected'));
end;
$$;

-- ============================================================
--  الإيداع + إشعارات + مكافأة إحالة بعد أول إيداع
-- ============================================================
create or replace function public.approve_deposit(p_deposit_id uuid, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_dep public.deposits%rowtype;
  v_new numeric(12,2);
  v_after boolean;
  v_reward numeric(12,2);
  v_ref public.referrals%rowtype;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;

  select * into v_dep from public.deposits where id = p_deposit_id for update;
  if not found then raise exception 'DEPOSIT_NOT_FOUND'; end if;
  if v_dep.status <> 'pending' then raise exception 'ALREADY_REVIEWED'; end if;

  update public.deposits
     set status='approved', reviewed_at=now(), reviewed_by=auth.uid(),
         admin_note=nullif(btrim(coalesce(p_note,'')),'')
   where id = p_deposit_id;

  update public.profiles set balance = balance + v_dep.amount
   where id = v_dep.user_id returning balance into v_new;

  insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
  values (v_dep.user_id, 'deposit', v_dep.amount, v_new, v_dep.id, 'إيداع مقبول');

  insert into public.notifications (user_id, title, body, kind)
  values (v_dep.user_id, 'تم قبول إيداعك ✅', 'اتضاف ' || v_dep.amount || ' لرصيدك.', 'deposit');

  -- مكافأة الإحالة لو الإعداد إنها بعد أول إيداع
  select coalesce(referral_after_deposit,false) into v_after from public.site_settings where id = 1;
  if v_after then
    select * into v_ref from public.referrals where referred_id = v_dep.user_id and status = 'pending' for update;
    if found then
      v_reward := coalesce(v_ref.amount, 0);
      update public.referrals set status='credited', credited_at=now() where id = v_ref.id;
      if v_reward > 0 then
        update public.profiles set balance = balance + v_reward, referral_credited = true where id = v_ref.referrer_id;
        update public.profiles set balance = balance + v_reward where id = v_dep.user_id;
        insert into public.notifications (user_id, title, body, kind)
        values (v_ref.referrer_id, 'مكافأة إحالة 🎁', 'صاحب كودك عمل أول إيداع، اتضاف ' || v_reward || ' لرصيدك.', 'referral');
        insert into public.notifications (user_id, title, body, kind)
        values (v_dep.user_id, 'مكافأة إحالة 🎁', 'اتضاف ' || v_reward || ' لرصيدك بعد أول إيداع.', 'referral');
      end if;
    end if;
  end if;

  return jsonb_build_object('deposit_id', p_deposit_id, 'balance', v_new);
end;
$$;

create or replace function public.reject_deposit(p_deposit_id uuid, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_dep public.deposits%rowtype;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  select * into v_dep from public.deposits where id = p_deposit_id for update;
  if not found then raise exception 'DEPOSIT_NOT_FOUND'; end if;
  if v_dep.status <> 'pending' then raise exception 'ALREADY_REVIEWED'; end if;

  update public.deposits
     set status='rejected', reviewed_at=now(), reviewed_by=auth.uid(),
         admin_note=nullif(btrim(coalesce(p_note,'')),'')
   where id = p_deposit_id;

  insert into public.notifications (user_id, title, body, kind)
  values (v_dep.user_id, 'طلب الإيداع اترفض',
    coalesce(nullif(btrim(coalesce(p_note,'')),''), 'كلّم خدمة العملاء لو في مشكلة في التحويل.'), 'deposit');

  return jsonb_build_object('deposit_id', p_deposit_id);
end;
$$;

-- ============================================================
--  إشعارات: قراءة الكل
-- ============================================================
create or replace function public.mark_notifications_read()
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  update public.notifications set is_read = true where user_id = auth.uid() and is_read = false;
  return jsonb_build_object('ok', true);
end;
$$;

-- ============================================================
--  RLS للجداول الجديدة
-- ============================================================
drop policy if exists coupons_select on public.coupons;
create policy coupons_select on public.coupons for select to authenticated using (public.is_owner());
drop policy if exists coupons_write on public.coupons;
create policy coupons_write on public.coupons for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists notif_select on public.notifications;
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid() or public.is_owner());
drop policy if exists notif_update on public.notifications;
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists reviews_select on public.reviews;
create policy reviews_select on public.reviews for select to anon, authenticated using (is_published or public.is_owner());
drop policy if exists reviews_write on public.reviews;
create policy reviews_write on public.reviews for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists faq_select on public.faq_items;
create policy faq_select on public.faq_items for select to anon, authenticated using (is_active or public.is_owner());
drop policy if exists faq_write on public.faq_items;
create policy faq_write on public.faq_items for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists referrals_select on public.referrals;
create policy referrals_select on public.referrals for select to authenticated
  using (referrer_id = auth.uid() or referred_id = auth.uid() or public.is_owner());

grant select on public.reviews, public.faq_items to anon, authenticated;
grant select, insert, update, delete on public.coupons, public.reviews, public.faq_items to authenticated;
grant select, update on public.notifications to authenticated;
grant select on public.referrals to authenticated;
grant execute on function public.validate_coupon(text) to authenticated;
grant execute on function public.place_order(uuid, text, int, text, text) to authenticated;
grant execute on function public.mark_notifications_read() to authenticated;

-- ============================================================
--  محتوى ابتدائي: أسئلة شائعة + تقييمات (المالك يعدلها)
-- ============================================================
insert into public.faq_items (question, answer, sort_order)
select * from (values
  ('إزاي أبدأ؟', 'اعمل حساب، اشحن رصيدك من صفحة «ايداع»، وبعدها اختار المنصة والخدمة والكمية وحط اللينك.', 1),
  ('الطلب بياخد قد إيه؟', 'معظم الطلبات بتبدأ خلال دقايق وساعات قليلة، والخدمات الكبيرة بتاخد وقت أطول. تقدر تتابع الحالة من «طلباتي».', 2),
  ('إزاي أشحن رصيدي؟', 'حوّل على فودافون كاش أو انستاباي على الرقم الموجود في صفحة «ايداع»، وبعدها ابعت طلب إيداع من حسابك. الرصيد يزيد بعد موافقة الإدارة.', 3),
  ('لو الطلب اتأخر أو فيه مشكلة؟', 'كلّم خدمة العملاء من زر واتساب، وهنراجع الطلب ونصلحه أو نرجّع رصيدك.', 4),
  ('ينفع ألغي الطلب؟', 'لو الطلب لسه ما اتنفذش، الإدارة بتلغيه والمبلغ بيرجع لرصيدك تلقائي.', 5),
  ('الكوبونات بتشتغل إزاي؟', 'لو عندك كود خصم، اكتبه في نافذة الطلب واضغط «تطبيق» قبل التأكيد.', 6),
  ('في نظام إحالة؟', 'أيوه، من صفحة «حسابي» هتلاقي كود الإحالة بتاعك ولينك جاهز. لما حد يسجل بيه، انت وهو بتاخدوا رصيد مكافأة.', 7)
) as v(question, answer, sort_order)
where not exists (select 1 from public.faq_items);

insert into public.reviews (name, rating, body, sort_order)
select * from (values
  ('أحمد م.', 5, 'التنفيذ سريع والأسعار أرخص من اللي كنت بستخدمه.', 1),
  ('سارة ع.', 5, 'أول مرة أشحن رصيد بالإيداع ووصل في نفس اليوم.', 2),
  ('محمود ر.', 4, 'الموقع سهل من الموبايل والدعم بيرد بسرعة على واتساب.', 3)
) as v(name, rating, body, sort_order)
where not exists (select 1 from public.reviews);
