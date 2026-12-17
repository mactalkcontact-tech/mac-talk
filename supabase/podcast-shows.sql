-- Mac&Talk live-audio podcast catalogue
-- This table stores podcast identities/series, not recorded audio episodes.
create table if not exists public.podcast_shows (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  slug text not null unique,
  title text not null check (char_length(title) between 2 and 120),
  description text,
  topic text,
  cover_image_url text,
  host_name text,
  participants text[] not null default '{}',
  creator_name text,
  accent_color text not null default '#ffc629',
  live_session_id uuid,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists podcast_shows_published_created_idx
  on public.podcast_shows (is_published, created_at desc);
create index if not exists podcast_shows_topic_idx
  on public.podcast_shows (topic);

alter table public.podcast_shows enable row level security;

drop policy if exists "Published podcast shows are public" on public.podcast_shows;
create policy "Published podcast shows are public"
  on public.podcast_shows for select
  using (is_published = true);

drop policy if exists "Owners can view their podcast shows" on public.podcast_shows;
create policy "Owners can view their podcast shows"
  on public.podcast_shows for select to authenticated
  using (owner_id = auth.uid());

drop policy if exists "Authenticated users can create podcast shows" on public.podcast_shows;
create policy "Authenticated users can create podcast shows"
  on public.podcast_shows for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "Owners can update their podcast shows" on public.podcast_shows;
create policy "Owners can update their podcast shows"
  on public.podcast_shows for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "Owners can delete their podcast shows" on public.podcast_shows;
create policy "Owners can delete their podcast shows"
  on public.podcast_shows for delete to authenticated
  using (owner_id = auth.uid());

create or replace function public.set_podcast_shows_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists podcast_shows_updated_at on public.podcast_shows;
create trigger podcast_shows_updated_at
before update on public.podcast_shows
for each row execute function public.set_podcast_shows_updated_at();
