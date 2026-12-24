begin;

-- Skill Up-style ops funnel. Official subscription counts still come from wallet/payment rows.
create table if not exists public.commercial_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public."user"(id) on delete set null,
  event_name text not null check (event_name in ('landing_view', 'paywall_viewed', 'plan_selected', 'add_to_cart')),
  plan_code text,
  properties jsonb not null default '{}'::jsonb check (jsonb_typeof(properties) = 'object'),
  occurred_at timestamptz not null default now()
);

create index if not exists commercial_events_name_time_idx
  on public.commercial_events(event_name, occurred_at desc);

alter table public.commercial_events enable row level security;
revoke all on public.commercial_events from anon, authenticated;
grant select, insert on public.commercial_events to service_role;
drop policy if exists commercial_events_service_insert on public.commercial_events;
create policy commercial_events_service_insert
  on public.commercial_events
  for insert
  to service_role
  with check (true);

commit;
