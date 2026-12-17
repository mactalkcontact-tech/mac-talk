-- Public Mac&Talk podcast library read access.
-- Run in Supabase SQL Editor. Only approved/published content is exposed.

grant select on public.podcast_shows to anon, authenticated;
grant select on public.podcast_episodes to anon, authenticated;
grant select on public.podcasts to anon, authenticated;

alter table public.podcast_shows enable row level security;
alter table public.podcast_episodes enable row level security;
alter table public.podcasts enable row level security;

drop policy if exists "Public can view published podcast shows" on public.podcast_shows;
create policy "Public can view published podcast shows"
on public.podcast_shows for select to anon, authenticated
using (is_published = true);

drop policy if exists "Public can view approved podcast episodes" on public.podcast_episodes;
create policy "Public can view approved podcast episodes"
on public.podcast_episodes for select to anon, authenticated
using (published = true and approval_status = 'approved');

drop policy if exists "Public can view approved podcasts" on public.podcasts;
create policy "Public can view approved podcasts"
on public.podcasts for select to anon, authenticated
using (approved = true and status = 'published');

-- Required when podcast_episodes.audio_path points to files in this bucket
-- and the page creates signed playback URLs for those approved episodes.
drop policy if exists "Public can create signed URLs for podcast audio" on storage.objects;
create policy "Public can create signed URLs for podcast audio"
on storage.objects for select to anon, authenticated
using (bucket_id = 'podcasts');
