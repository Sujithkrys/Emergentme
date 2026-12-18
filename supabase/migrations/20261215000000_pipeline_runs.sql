-- Which backend process is running a project's pipeline, with a heartbeat.
-- One row per project while its pipeline (new project or edit turn) runs; deleted when it ends.
-- A backend only fails `working` projects whose row is missing or stale (no heartbeat for about
-- 1 min), so a restart, an overlapping deploy or a second instance never fails work that another
-- live process is still doing. See docs/ARCHITECTURE.md ("Backend").
create table public.pipeline_runs (
  project_id   uuid primary key references public.projects (id) on delete cascade,
  owner        text not null,
  started_at   timestamptz not null default now(),
  heartbeat_at timestamptz not null default now()
);

create index pipeline_runs_owner_idx on public.pipeline_runs (owner);

alter table public.pipeline_runs enable row level security;
