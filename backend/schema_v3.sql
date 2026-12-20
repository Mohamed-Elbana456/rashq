-- ============================================================
--  Rashq v3 — حماية محاولات الدخول (قفل مؤقت بعد محاولات فاشلة)
-- ============================================================
create table if not exists public.login_attempts (
  email_key    text primary key,
  failed       int not null default 0,
  locked_until timestamptz,
  updated_at   timestamptz not null default now()
);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;

create or replace function public.login_check(p_email text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_key text := md5(lower(btrim(coalesce(p_email,''))));
  v_row public.login_attempts%rowtype;
begin
  select * into v_row from public.login_attempts where email_key = v_key;
  if not found then return jsonb_build_object('locked', false, 'remaining', 0); end if;
  if v_row.locked_until is not null and v_row.locked_until > now() then
    return jsonb_build_object('locked', true,
      'remaining', ceil(extract(epoch from (v_row.locked_until - now())))::int);
  end if;
  return jsonb_build_object('locked', false, 'remaining', 0);
end;
$$;

create or replace function public.login_record(p_email text, p_ok boolean)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_key text := md5(lower(btrim(coalesce(p_email,''))));
  v_row public.login_attempts%rowtype;
  v_max int := 5;
  v_lock int := 10; -- دقايق
begin
  if coalesce(btrim(p_email),'') = '' then return jsonb_build_object('ok', false); end if;
  if p_ok then
    delete from public.login_attempts where email_key = v_key;
    return jsonb_build_object('ok', true);
  end if;
  insert into public.login_attempts(email_key, failed, updated_at)
  values (v_key, 1, now())
  on conflict (email_key) do update set failed = public.login_attempts.failed + 1, updated_at = now()
  returning * into v_row;
  if v_row.failed >= v_max then
    update public.login_attempts
       set failed = 0, locked_until = now() + (v_lock || ' minutes')::interval
     where email_key = v_key;
    return jsonb_build_object('ok', true, 'locked', true, 'lock_minutes', v_lock);
  end if;
  return jsonb_build_object('ok', true, 'locked', false, 'failed', v_row.failed);
end;
$$;

grant execute on function public.login_check(text) to anon, authenticated;
grant execute on function public.login_record(text, boolean) to anon, authenticated;
