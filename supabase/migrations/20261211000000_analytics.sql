-- Analítica web de DJ BADI. Solo el servidor (service_role) lee y escribe.
-- No se almacenan direcciones IP ni agentes de usuario.

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  type text not null check (type in (
    'pageview', 'whatsapp_click', 'booking_click', 'booking_submit',
    'music_play', 'video_play', 'music_link', 'video_link', 'social_click'
  )),
  label text check (char_length(label) <= 80),
  visitor_id uuid not null,
  session_id uuid not null
);

create index if not exists analytics_events_created_at_idx
  on public.analytics_events (created_at);

-- RLS activo y sin políticas: las claves públicas no pueden leer ni escribir.
alter table public.analytics_events enable row level security;
revoke all on table public.analytics_events from anon, authenticated;
grant select, insert on table public.analytics_events to service_role;

-- Resumen de los últimos p_days días (hora de Bolivia).
create or replace function public.analytics_summary(p_days integer default 30)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select
      (now() at time zone 'America/La_Paz')::date as today,
      (select (min(created_at) at time zone 'America/La_Paz')::date
         from public.analytics_events) as since
  ),
  bounds as (
    select today, since,
      greatest(today - (least(greatest(p_days, 1), 365) - 1), since) as first_day
    from params
  ),
  events as (
    select e.*, (e.created_at at time zone 'America/La_Paz')::date as day
    from public.analytics_events e, bounds b
    where e.created_at >= (b.first_day::timestamp at time zone 'America/La_Paz')
  ),
  totals as (
    select jsonb_build_object(
      'visitors', count(distinct visitor_id),
      'sessions', count(distinct session_id),
      'visits', count(*) filter (where type = 'pageview'),
      'whatsapp', count(*) filter (where type = 'whatsapp_click'),
      'bookingClicks', count(*) filter (where type = 'booking_click'),
      'bookingSubmits', count(*) filter (where type = 'booking_submit')
    ) as value
    from events
  ),
  days as (
    -- Solo desde que existe medición: no se rellenan fechas anteriores
    select d::date as day
    from bounds b,
      generate_series(b.first_day::timestamp, b.today::timestamp, interval '1 day') d
    where b.since is not null
  ),
  daily as (
    select d.day,
      count(*) filter (where e.type = 'pageview') as visits,
      count(distinct e.session_id) as sessions,
      count(distinct e.visitor_id) as visitors
    from days d left join events e on e.day = d.day
    group by d.day
  ),
  interactions as (
    select type, coalesce(label, '') as label, count(*) as total
    from events
    where type <> 'pageview'
    group by 1, 2
    order by total desc, type, label
    limit 40
  )
  select jsonb_build_object(
    'since', (select since from bounds),
    'totals', (select value from totals),
    'daily', coalesce((select jsonb_agg(to_jsonb(daily) order by day) from daily), '[]'::jsonb),
    'interactions', coalesce((select jsonb_agg(to_jsonb(interactions) order by total desc) from interactions), '[]'::jsonb)
  );
$$;

revoke all on function public.analytics_summary(integer) from public, anon, authenticated;
grant execute on function public.analytics_summary(integer) to service_role;
