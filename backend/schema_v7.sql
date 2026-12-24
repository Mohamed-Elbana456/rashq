-- ============================================================
--  Rashq v7 — حماية حساب المالك (لا يُحذف ولا يُعدّل من أي مالك تاني)
-- ============================================================

create table if not exists public.protected_owners (
  email      text primary key,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.protected_owners enable row level security;
revoke all on public.protected_owners from anon, authenticated;
insert into public.protected_owners(email, note)
values ('mohamedelbana100500@gmail.com', 'owner protected account')
on conflict (email) do nothing;

create table if not exists public.security_log (
  id           bigserial primary key,
  created_at   timestamptz not null default now(),
  actor        uuid,
  actor_email  text,
  action       text not null,
  target       uuid,
  target_email text,
  detail       text
);
alter table public.security_log enable row level security;
revoke all on public.security_log from anon, authenticated;
create index if not exists security_log_idx on public.security_log(created_at desc);

-- الحساب محمي لو: عنده صف مالك + بريده في قائمة الحماية
create or replace function public.is_protected_user(p_uid uuid)
returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1
      from public.owners o
      join public.profiles p on p.id = o.user_id
      join public.protected_owners po on lower(po.email) = lower(coalesce(p.email,''))
     where o.user_id = p_uid
  );
$$;

create or replace function public.log_security(p_action text, p_target uuid, p_target_email text, p_detail text)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  insert into public.security_log(actor, actor_email, action, target, target_email, detail)
  values (auth.uid(), (select email from public.profiles where id = auth.uid()),
          p_action, p_target, p_target_email, p_detail);
end;
$$;

-- ---------- حماية صف البروفايل ----------
create or replace function public.protect_profile_row()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  -- عمليات الـ backend (service role / SQL editor) مسموحة: دي القناة الوحيدة للتصرف
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if not public.is_protected_user(old.id) then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    perform public.log_security('delete_protected_account', old.id, old.email, 'محاولة حذف حساب المالك المحمي');
    return null;
  end if;
  if new.role is distinct from old.role
     or new.email is distinct from old.email
     or new.is_blocked is distinct from old.is_blocked then
    perform public.log_security('modify_protected_account', old.id, old.email,
      'محاولة تعديل بيانات المالك المحمي (role ' || coalesce(old.role,'') || ' -> ' || coalesce(new.role,'') ||
      ' | blocked ' || coalesce(old.is_blocked::text,'') || ' -> ' || coalesce(new.is_blocked::text,'') || ')');
    new.role := old.role;
    new.email := old.email;
    new.is_blocked := old.is_blocked;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_trg on public.profiles;
create trigger protect_profile_trg
before update or delete on public.profiles
for each row execute function public.protect_profile_row();

-- ---------- حماية حساب الدخول نفسه (البريد/كلمة السر/الحذف) ----------
create or replace function public.protect_auth_user_row()
returns trigger
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if public.is_protected_user(old.id) then
      perform public.log_security('delete_protected_login', old.id, old.email, 'محاولة حذف حساب دخول المالك المحمي');
      return null;
    end if;
    return old;
  end if;
  if public.is_protected_user(old.id) then
    if new.email is distinct from old.email or new.encrypted_password is distinct from old.encrypted_password then
      perform public.log_security('modify_protected_login', old.id, old.email,
        'محاولة تغيير بريد/كلمة سر المالك المحمي');
      new.email := old.email;
      new.encrypted_password := old.encrypted_password;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_auth_user_trg on auth.users;
create trigger protect_auth_user_trg
before update or delete on auth.users
for each row execute function public.protect_auth_user_row();

-- ---------- إزالة مالك: ترفض للمحمي + تتسجل ----------
create or replace function public.admin_remove_owner(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_total int;
  v_email text;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if p_user_id = auth.uid() then raise exception 'CANNOT_REMOVE_SELF'; end if;
  select email into v_email from public.profiles where id = p_user_id;

  if public.is_protected_user(p_user_id) then
    perform public.log_security('remove_protected_owner', p_user_id, v_email, 'محاولة إزالة المالك المحمي من قائمة المالكين');
    return jsonb_build_object('ok', false, 'error', 'PROTECTED_ACCOUNT');
  end if;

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

-- ---------- تعديل عميل: ترفض للمحمي ----------
create or replace function public.admin_update_customer(
  p_user_id uuid,
  p_is_blocked boolean default null,
  p_full_name text default null,
  p_phone text default null
)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_email text;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  select email into v_email from public.profiles where id = p_user_id;

  if public.is_protected_user(p_user_id) then
    perform public.log_security('update_protected_account', p_user_id, v_email,
      'محاولة تعديل حساب المالك المحمي من لوحة التحكم');
    return jsonb_build_object('ok', false, 'error', 'PROTECTED_ACCOUNT');
  end if;

  update public.profiles
     set is_blocked = coalesce(p_is_blocked, is_blocked),
         full_name  = coalesce(nullif(btrim(coalesce(p_full_name,'')), ''), full_name),
         phone      = coalesce(nullif(btrim(coalesce(p_phone,'')), ''), phone)
   where id = p_user_id;
  return jsonb_build_object('ok', true, 'user_id', p_user_id);
end;
$$;

-- ---------- تعديل الرصيد: مسموح لكن يتسجل للمحمي ----------
create or replace function public.admin_adjust_balance(p_user_id uuid, p_amount numeric, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_new numeric(12,2);
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if p_amount is null or p_amount = 0 then raise exception 'INVALID_AMOUNT'; end if;

  update public.profiles set balance = balance + p_amount
   where id = p_user_id returning balance into v_new;
  if v_new is null then raise exception 'USER_NOT_FOUND'; end if;

  insert into public.transactions (user_id, kind, amount, balance_after, ref_id, note)
  values (p_user_id, 'adjust', p_amount, v_new, null, coalesce(nullif(btrim(coalesce(p_note,'')), ''), 'تعديل يدوي من المالك'));

  if public.is_protected_user(p_user_id) then
    perform public.log_security('adjust_protected_balance', p_user_id,
      (select email from public.profiles where id = p_user_id), 'تعديل رصيد المالك المحمي بمبلغ ' || p_amount);
  end if;

  return jsonb_build_object('user_id', p_user_id, 'balance', v_new);
end;
$$;

-- ---------- قائمة المالكين + سجل الأمان ----------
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
      'is_me', o.user_id = auth.uid(),
      'is_protected', public.is_protected_user(o.user_id)
    ) order by o.granted_at), '[]'::jsonb)
    into v
    from public.owners o
    left join auth.users u on u.id = o.user_id
    left join public.profiles p on p.id = o.user_id;
  return v;
end;
$$;

create or replace function public.admin_security_log(p_limit int default 100)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v jsonb;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'at', l.created_at, 'action', l.action,
      'actor_email', l.actor_email, 'target_email', l.target_email, 'detail', l.detail
    ) order by l.created_at desc), '[]'::jsonb)
    into v
    from (select * from public.security_log order by created_at desc limit greatest(1, least(coalesce(p_limit,100), 300))) l;
  return v;
end;
$$;

grant execute on function public.admin_list_owners() to authenticated;
grant execute on function public.admin_remove_owner(uuid) to authenticated;
grant execute on function public.admin_update_customer(uuid, boolean, text, text) to authenticated;
grant execute on function public.admin_adjust_balance(uuid, numeric, text) to authenticated;
grant execute on function public.admin_security_log(int) to authenticated;
grant execute on function public.is_protected_user(uuid) to authenticated;
