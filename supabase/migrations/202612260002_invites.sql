begin;
create schema if not exists habit_private;
revoke all on schema habit_private from public,anon,authenticated;
create table habit_private.invites(email text primary key check(email=lower(email)));
alter table habit_private.invites enable row level security;
revoke all on habit_private.invites from public,anon,authenticated;
create function habit_private.require_invite() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from habit_private.invites where email=lower(new.email)) then
  raise exception 'Acesso restrito';
 end if;
 new.raw_app_meta_data=coalesce(new.raw_app_meta_data,'{}'::jsonb)||'{"habit_access":true}'::jsonb;
 return new;
end;
$$;
revoke execute on function habit_private.require_invite() from public,anon,authenticated;
create trigger require_habit_invite before insert or update of email on auth.users for each row execute function habit_private.require_invite();
commit;
