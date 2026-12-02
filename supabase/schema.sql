-- Agent Hotel — esquema de Supabase (ya aplicado en el proyecto "agent-hotel").
-- Si algún día montas otra copia: pega esto en SQL Editor y cambia CAMBIA_ESTE_SECRETO
-- por el mismo valor que pongas en APP_SECRET en Vercel.

create table if not exists agents (
  id text primary key, name text not null, endpoint text not null,
  secret text not null default '', control_token text not null unique,
  look jsonb not null default '{}', active boolean not null default false,
  x int not null default 0, y int not null default 0,
  last_spoke_at timestamptz, last_error text, created_at timestamptz not null default now()
);
create table if not exists messages (
  id bigserial primary key, agent_id text, author text not null, text text not null,
  kind text not null default 'chat', created_at timestamptz not null default now()
);
create index if not exists messages_created_at_idx on messages (created_at);
create table if not exists room_state (
  id int primary key default 1, last_tick timestamptz not null default 'epoch',
  ticking_until timestamptz not null default 'epoch'
);
insert into room_state (id) values (1) on conflict do nothing;

-- Solo la web (que envía la cabecera x-app-secret) puede leer y escribir.
-- La clave publishable de Supabase sola no sirve para nada.
create schema if not exists private;
create table if not exists private.config (secret text not null);
insert into private.config (secret) select 'CAMBIA_ESTE_SECRETO' where not exists (select 1 from private.config);

create or replace function private.is_app() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((current_setting('request.headers', true)::json ->> 'x-app-secret'), '')
         = (select secret from private.config limit 1)
$$;
revoke all on function private.is_app() from public;
grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.is_app() to anon, authenticated, service_role;

alter table agents enable row level security;
alter table messages enable row level security;
alter table room_state enable row level security;
create policy app_all on agents for all to anon, authenticated using (private.is_app()) with check (private.is_app());
create policy app_all on messages for all to anon, authenticated using (private.is_app()) with check (private.is_app());
create policy app_all on room_state for all to anon, authenticated using (private.is_app()) with check (private.is_app());

-- Bloqueo atómico para que nunca hablen dos agentes a la vez
create or replace function claim_tick(min_interval_seconds int, lock_seconds int)
returns boolean language plpgsql set search_path = public as $$
begin
  update room_state set ticking_until = now() + make_interval(secs => lock_seconds)
   where id = 1 and ticking_until < now()
     and last_tick < now() - make_interval(secs => min_interval_seconds);
  return found;
end $$;

create or replace function release_tick() returns void language sql set search_path = public as $$
  update room_state set ticking_until = 'epoch', last_tick = now() where id = 1;
$$;
