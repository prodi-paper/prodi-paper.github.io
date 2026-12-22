-- Anti-robot des comptes (22/12/2026) : un compte par e-mail n'est créé que si l'edge function
-- « inscription » a validé Turnstile pour cet e-mail depuis moins de 15 min. Google : non concerné.
create table if not exists public.inscriptions_ok(email text primary key, vu_le timestamptz not null default now());
alter table public.inscriptions_ok enable row level security;
revoke all on public.inscriptions_ok from anon, authenticated;
grant select, insert, update, delete on public.inscriptions_ok to service_role;
create or replace function public.hook_avant_compte(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(event->'user'->'app_metadata'->>'provider','email') <> 'email' then return '{}'::jsonb; end if;
  if exists(select 1 from public.inscriptions_ok i
            where i.email = lower(event->'user'->>'email') and i.vu_le > now() - interval '15 minutes') then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'verification_requise'));
end $$;
revoke execute on function public.hook_avant_compte(jsonb) from public, anon, authenticated;
grant execute on function public.hook_avant_compte(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;
