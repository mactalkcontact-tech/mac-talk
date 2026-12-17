-- Mac&Talk public website access
-- Run in Supabase Dashboard > SQL Editor.
--
-- Visitors can read approved live sessions, approved ratings and approved
-- comments without signing in. Only authenticated users can submit ratings
-- and comments. Draft/unapproved live sessions remain hidden from visitors.

alter table public.live_sessions enable row level security;
alter table public.content_feedback enable row level security;
alter table public.content_comments enable row level security;

grant select on public.live_sessions to anon, authenticated;
grant select on public.content_feedback to anon, authenticated;
grant select on public.content_comments to anon, authenticated;
grant insert on public.content_feedback to authenticated;
grant insert on public.content_comments to authenticated;

drop policy if exists "Public can view approved live sessions" on public.live_sessions;
create policy "Public can view approved live sessions"
on public.live_sessions
for select
to anon, authenticated
using (approved = true);

drop policy if exists "Public can view approved feedback" on public.content_feedback;
create policy "Public can view approved feedback"
on public.content_feedback
for select
to anon, authenticated
using (approved = true);

drop policy if exists "Signed-in users can submit feedback" on public.content_feedback;
create policy "Signed-in users can submit feedback"
on public.content_feedback
for insert
to authenticated
with check (
  auth.uid() = user_id
  and approved = true
  and rating between 1 and 5
  and content_type in ('live', 'podcast')
);

drop policy if exists "Public can view approved comments" on public.content_comments;
create policy "Public can view approved comments"
on public.content_comments
for select
to anon, authenticated
using (approved = true);

drop policy if exists "Signed-in users can submit comments" on public.content_comments;
create policy "Signed-in users can submit comments"
on public.content_comments
for insert
to authenticated
with check (
  auth.uid() = user_id
  and approved = false
  and content_type in ('live', 'podcast')
  and length(trim(comment)) between 1 and 1000
);
