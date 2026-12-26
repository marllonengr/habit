begin;
create table public.habit_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision integer not null default 1 check(revision > 0),
 payload jsonb not null check (
  jsonb_typeof(payload)='object' and payload ?& array['schema','rev','start','items','logs','accent','compact']
  and payload->'schema'='1'::jsonb and jsonb_typeof(payload->'items')='array'
  and jsonb_typeof(payload->'logs')='object' and jsonb_typeof(payload->'compact')='boolean'
  and jsonb_typeof(payload->'rev')='number' and jsonb_typeof(payload->'accent')='number'
  and jsonb_typeof(payload->'start')='string' and payload->>'start' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  and octet_length(payload::text)<=8388608)
);
alter table public.habit_state enable row level security;
revoke all on public.habit_state from anon,authenticated,public;
grant select,insert,update(revision,payload) on public.habit_state to authenticated;
-- app_metadata é controlado pelo administrador, não pelo perfil editável.
create policy personal on public.habit_state for all to authenticated
 using ((select auth.uid())=user_id and (select auth.jwt())->'app_metadata'->>'habit_access'='true')
 with check ((select auth.uid())=user_id and (select auth.jwt())->'app_metadata'->>'habit_access'='true');
create function public.habit_revision() returns trigger language plpgsql set search_path='' as $$
begin
 if (tg_op='INSERT' and new.revision<>1) or (tg_op='UPDATE' and new.revision<>old.revision+1) then
  raise exception 'Revisão inválida';
 end if;
 return new;
end;
$$;
create trigger enforce_revision before insert or update on public.habit_state for each row execute function public.habit_revision();
commit;
