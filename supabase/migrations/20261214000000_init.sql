-- Mintframe video engine: core tables. See docs/ARCHITECTURE.md ("Database").
-- RLS is enabled with no policies: only server code connecting as postgres can read or write.

create extension if not exists pgcrypto;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create table public.projects (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default 'Untitled video',
  prompt      text not null,
  template_id text,
  settings    jsonb not null default '{}'::jsonb,
  status      text not null default 'idle' check (status in ('idle', 'working', 'error')),
  error       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.spec_versions (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version    int  not null,
  spec       jsonb not null,
  source     text not null check (source in ('director', 'qa-fix', 'edit')),
  notes      text,
  created_at timestamptz not null default now(),
  unique (project_id, version)
);

create table public.chat_items (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  seq        bigint generated always as identity,
  payload    jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index chat_items_project_seq on public.chat_items (project_id, seq);

create table public.jobs (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references public.projects(id) on delete cascade,
  spec_version_id uuid not null references public.spec_versions(id) on delete cascade,
  kind            text not null check (kind in ('stills', 'render')),
  status          text not null default 'queued' check (status in ('queued', 'running', 'done', 'error')),
  progress        real not null default 0,
  params          jsonb not null default '{}'::jsonb,
  result          jsonb,
  error           text,
  attempts        int  not null default 0,
  locked_by       text,
  locked_at       timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index jobs_queue on public.jobs (status, created_at);

create table public.frames (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references public.projects(id) on delete cascade,
  spec_version_id uuid not null references public.spec_versions(id) on delete cascade,
  scene_id        text not null,
  url             text not null,
  created_at      timestamptz not null default now()
);

create table public.videos (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references public.projects(id) on delete cascade,
  spec_version_id uuid not null references public.spec_versions(id) on delete cascade,
  version         int  not null,
  url             text not null,
  poster_url      text,
  duration_sec    real not null,
  width           int  not null,
  height          int  not null,
  aspect          text not null,
  created_at      timestamptz not null default now()
);

create trigger projects_touch   before update on public.projects   for each row execute function public.touch_updated_at();
create trigger chat_items_touch before update on public.chat_items for each row execute function public.touch_updated_at();
create trigger jobs_touch       before update on public.jobs       for each row execute function public.touch_updated_at();

-- Wake the worker when a job is queued.
create or replace function public.notify_job() returns trigger
language plpgsql as $$
begin
  perform pg_notify('jobs', new.id::text);
  return new;
end $$;
create trigger jobs_notify after insert on public.jobs for each row execute function public.notify_job();

alter table public.projects      enable row level security;
alter table public.spec_versions enable row level security;
alter table public.chat_items    enable row level security;
alter table public.jobs          enable row level security;
alter table public.frames        enable row level security;
alter table public.videos        enable row level security;

-- Media bucket: public read for local development (switch to signed URLs before going online).
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 1073741824)
on conflict (id) do nothing;
