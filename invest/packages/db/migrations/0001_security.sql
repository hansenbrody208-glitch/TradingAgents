-- Row-level security applies to table owners only when it is forced. Drizzle cannot express that.
do $$
declare
  target record;
begin
  for target in
    select schemaname, tablename from pg_tables where schemaname in ('app', 'market', 'ops', 'private')
  loop
    execute format('alter table %I.%I force row level security', target.schemaname, target.tablename);
  end loop;
end
$$;
--> statement-breakpoint
grant usage on schema app, market to authenticated;
--> statement-breakpoint
grant select, insert, update, delete on all tables in schema app to authenticated;
--> statement-breakpoint
grant select on all tables in schema market to authenticated;
--> statement-breakpoint

-- The role the web server logs in as. It has no rights of its own (noinherit), so a query that forgets to say
-- which user it is for is refused instead of returning everything. It cannot log in until `npm run db:setup`
-- gives it a password.
do $$
begin
  if not exists (select from pg_roles where rolname = 'app_server') then
    create role app_server nologin noinherit;
  end if;
end
$$;
--> statement-breakpoint
grant authenticated to app_server;
--> statement-breakpoint
alter role app_server set statement_timeout = '10s';
--> statement-breakpoint
alter role app_server set idle_in_transaction_session_timeout = '15s';
--> statement-breakpoint

-- Second lock on sign-ups. Supabase's own setting is the first, and one misclick could turn it back on.
create function private.require_allowed_email() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select from private.allowed_emails where email = lower(new.email)) then
    raise exception 'This address cannot have an account.' using errcode = 'insufficient_privilege';
  end if;
  return new;
end
$$;
--> statement-breakpoint
revoke all on function private.require_allowed_email() from public;
--> statement-breakpoint
create trigger require_allowed_email
before insert or update of email on auth.users
for each row execute function private.require_allowed_email();
--> statement-breakpoint

-- Counts one attempt and says whether it is still within the limit.
create function ops.hit_rate_limit(p_key text, p_limit integer, p_window interval) returns boolean
language sql security definer set search_path = ''
as $$
  delete from ops.rate_limits where window_started_at < now() - interval '1 day';

  insert into ops.rate_limits as existing (key, window_started_at, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    window_started_at =
      case when existing.window_started_at <= now() - p_window then now() else existing.window_started_at end,
    hits = case when existing.window_started_at <= now() - p_window then 1 else existing.hits + 1 end
  returning hits <= p_limit;
$$;
--> statement-breakpoint
revoke all on function ops.hit_rate_limit(text, integer, interval) from public;
--> statement-breakpoint
grant usage on schema ops to app_server;
--> statement-breakpoint
grant execute on function ops.hit_rate_limit(text, integer, interval) to app_server;
