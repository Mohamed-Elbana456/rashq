-- ============================================================
--  Rashq v4 — إدارة المالكين من لوحة التحكم
-- ============================================================
insert into public.owner_allowlist(email, note)
values ('mohamedelbana100500@gmail.com', 'owner')
on conflict (email) do nothing;

-- ترقية أي حساب موجود بنفس البريد
update public.profiles p set role = 'owner'
 where lower(p.email) in (select lower(a.email) from public.owner_allowlist a)
   and p.role <> 'owner';

create or replace function public.admin_list_owners()
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_rows jsonb;
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'email', a.email,
           'note', a.note,
           'created_at', a.created_at,
           'has_account', exists (select 1 from public.profiles p where lower(p.email) = lower(a.email)),
           'is_me', lower(a.email) = lower(coalesce(auth.jwt() ->> 'email',''))
         ) order by a.created_at), '[]'::jsonb)
    into v_rows from public.owner_allowlist a;
  return v_rows;
end;
$$;

create or replace function public.admin_add_owner(p_email text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_email text := lower(btrim(coalesce(p_email,'')));
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if v_email = '' or position('@' in v_email) < 2 or position('.' in v_email) < 3 then
    raise exception 'INVALID_EMAIL';
  end if;
  insert into public.owner_allowlist(email, note) values (v_email, 'owner')
  on conflict (email) do nothing;
  update public.profiles set role = 'owner' where lower(email) = v_email;
  return jsonb_build_object('ok', true, 'email', v_email);
end;
$$;

create or replace function public.admin_remove_owner(p_email text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(coalesce(p_email,'')));
  v_total int;
  v_me text := lower(coalesce(auth.jwt() ->> 'email',''));
begin
  if not public.is_owner() then raise exception 'NOT_OWNER'; end if;
  if v_email = '' then raise exception 'INVALID_EMAIL'; end if;
  if v_email = v_me then raise exception 'CANNOT_REMOVE_SELF'; end if;

  select count(*) into v_total from public.owner_allowlist;
  if v_total <= 1 then raise exception 'LAST_OWNER'; end if;
  if not exists (select 1 from public.owner_allowlist where lower(email) = v_email) then
    raise exception 'OWNER_NOT_FOUND';
  end if;

  delete from public.owner_allowlist where lower(email) = v_email;
  update public.profiles set role = 'customer' where lower(email) = v_email;
  return jsonb_build_object('ok', true, 'email', v_email);
end;
$$;

grant execute on function public.admin_list_owners() to authenticated;
grant execute on function public.admin_add_owner(text) to authenticated;
grant execute on function public.admin_remove_owner(text) to authenticated;
