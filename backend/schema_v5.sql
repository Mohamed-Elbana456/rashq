-- ============================================================
--  Rashq v5 — تحصين صلاحية المالك (الأمان)
--  الملكية بقت مربوطة بـ user_id مش بالإيميل المكتوب في التسجيل.
--  شغّل الملف ده بعد v4.
-- ============================================================

create table if not exists public.owners (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid,
  granted_at timestamptz not null default now(),
  note       text
);
alter table public.owners enable row level security;
revoke all on public.owners from anon, authenticated;

create table if not exists public.owner_claims (
  id         uuid primary key default gen_random_uuid(),
  code_hash  text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by    uuid,
  used_at    timestamptz
);
alter table public.owner_claims enable row level security;
revoke all on public.owner_claims from anon, authenticated;

-- المصدر الوحيد للتحقق من الملكية
create or replace function public.is_owner()
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.owners o where o.user_id = auth.uid());
$$;

-- أي حساب جديد = عميل عادي دايمًا (مفيش ترقية بالإيميل)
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
  loop
    v_code := 'R' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,7));
    exit when not exists (select 1 from public.profiles p where p.referral_code = v_code);
  end loop;

  insert into public.profiles (id, email, full_name, role, referral_code)
  values (
    new.id, new.email,
    nullif(coalesce(new.raw_user_meta_data->>'full_name',''),''),
    'customer',
    v_code
  )
  on conflict (id) do nothing;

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

-- تفعيل المالك بكود لمرة واحدة (bootstrap) — الكود سر عند صاحب الموقع
create or replace function public.claim_owner(p_code text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
  v_claim public.owner_claims%rowtype;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if coalesce(btrim(p_code),'') = '' then raise exception 'INVALID_CODE'; end if;

  v_hash := encode(sha256(convert_to(upper(btrim(p_code)), 'UTF8')), 'hex');
  select * into v_claim from public.owner_claims where code_hash = v_hash for update;
  if not found then raise exception 'INVALID_CODE'; end if;
  if v_claim.used_by is not null then raise exception 'INVALID_CODE'; end if;
  if v_claim.expires_at < now() then raise exception 'INVALID_CODE'; end if;

  insert into public.owners (user_id, note) values (v_uid, 'bootstrap claim')
  on conflict (user_id) do nothing;
  update public.profiles set role = 'owner' where id = v_uid;
  update public.owner_claims set used_by = v_uid, used_at = now() where id = v_claim.id;

  return jsonb_build_object('ok', true);
end;
$$;

-- قائمة المالكين (بالحسابات)
create or replace function public.admin_list_owners()
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v jsonb;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', o.user_id,
      'email', coalesce(u.email, p.email),
      'granted_at', o.granted_at,
      'granted_by', (select uu.email from auth.users uu where uu.id = o.granted_by),
      'is_me', o.user_id = auth.uid()
    ) order by o.granted_at), '[]'::jsonb)
    into v
    from public.owners o
    left join auth.users u on u.id = o.user_id
    left join public.profiles p on p.id = o.user_id;
  return v;
end;
$$;

-- إضافة مالك: لازم يكون عنده حساب بالفعل
create or replace function public.admin_add_owner(p_email text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_uid uuid;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if v_email = '' or position('@' in v_email) < 2 then raise exception 'INVALID_EMAIL'; end if;

  select id into v_uid from auth.users where lower(email) = v_email limit 1;
  if v_uid is null then raise exception 'NO_ACCOUNT'; end if;

  insert into public.owners (user_id, granted_by, note) values (v_uid, auth.uid(), 'added by owner')
  on conflict (user_id) do nothing;
  update public.profiles set role = 'owner' where id = v_uid;
  return jsonb_build_object('ok', true, 'user_id', v_uid, 'email', v_email);
end;
$$;

-- إزالة مالك بالـ user_id
create or replace function public.admin_remove_owner(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_total int;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if p_user_id = auth.uid() then raise exception 'CANNOT_REMOVE_SELF'; end if;
  select count(*) into v_total from public.owners;
  if v_total <= 1 then raise exception 'LAST_OWNER'; end if;
  if not exists (select 1 from public.owners where user_id = p_user_id) then
    raise exception 'OWNER_NOT_FOUND';
  end if;
  delete from public.owners where user_id = p_user_id;
  update public.profiles set role = 'customer' where id = p_user_id;
  return jsonb_build_object('ok', true, 'user_id', p_user_id);
end;
$$;

grant execute on function public.claim_owner(text) to authenticated;
grant execute on function public.admin_list_owners() to authenticated;
grant execute on function public.admin_add_owner(text) to authenticated;
grant execute on function public.admin_remove_owner(uuid) to authenticated;

-- جدول الإيميلات القديم مبقاش بيمنح أي صلاحية — بنشيله نهائيًا
drop table if exists public.owner_allowlist;
