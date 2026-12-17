# Mac&Talk — Next.js + React + TypeScript

This project ports the supplied Mac&Talk HTML/CSS/JavaScript site into the Next.js App Router. The page structure is rendered by React (`app/page.tsx`), the original stylesheet is retained, and the existing Supabase-driven site behavior is carried by `lib/legacy-site.ts` as a client-side compatibility adapter.

## Requirements

- Node.js 20.9 or newer
- npm
- Existing Supabase project and its current tables, policies, and Storage bucket

## Install and run

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

For Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

## Production build

```bash
npm run build
npm start
```

## Supabase configuration

The provided project reference and publishable key are prefilled in `.env.example` to preserve the connection in the supplied source. You can replace them with your own public project URL and publishable/anon key in `.env.local` or your hosting provider's environment settings. These are browser-visible public credentials; never put a Supabase service-role key in a `NEXT_PUBLIC_` variable.

The existing adapter retains the original database/storage operations and table names, including `podcast_episodes`, `live_sessions`, `live_session_invitees`, `profiles`, `content_feedback`, `content_comments`, and the `podcasts` Storage bucket. Their schema and RLS policies must remain configured in Supabase as before.

## Project structure

```text
mactalk-nextjs/
├── app/
│   ├── layout.tsx          # App Router root layout + metadata
│   ├── page.tsx            # React-rendered Mac&Talk home page
│   ├── globals.css         # Tailwind layers
│   └── mactalk.css         # Original site stylesheet, preserved
├── lib/
│   └── legacy-site.ts      # Supabase, live/podcast, audio, account, feedback,
│                           # share, calendar, carousel and refresh behavior
├── public/
│   └── style-original.css  # Original CSS backup
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
├── postcss.config.js
├── tailwind.config.ts
├── tsconfig.json
└── README.md
```

## Important porting note

The original JavaScript relies heavily on DOM-generated cards and delegated DOM events. To avoid changing behavior during the framework migration, that logic is retained in a TypeScript client adapter rather than rewritten into new state-driven React card components in this first conversion. The page shell and static page content are React JSX, while dynamic podcast/live cards continue to use the original rendering and Supabase workflows. The adapter is marked as a compatibility boundary and is not yet a fully idiomatic, strongly typed React rewrite. This is intentional to prioritize feature parity and avoid silently changing the database behavior.

The original HTML references `class-student.html`, but that separate page was not included in the uploaded files. Add or port that page separately if you want the “Our Students” navigation destination available in this project.

The original HTML also references `mac-talk-icon.png`; place your existing icon file in `public/mac-talk-icon.png` to retain the favicon.


## Public viewing and member feedback

The public homepage loads live, upcoming and ended sessions without requiring a
visitor to sign in. The live-session query intentionally shows only rows where
`approved = true`; keep unapproved rows as drafts until they are ready to publish.
The visitor does not need an account to view a session or open its public join
link. The existing feedback handlers request sign-in only when someone submits
a rating or comment.

Run `supabase/public-access-policies.sql` in Supabase SQL Editor to configure
public read access for approved sessions, ratings and comments, and authenticated
insert access for ratings/comments. Review any existing policies first if your
project has custom access rules. The SQL assumes the columns already used by the
website: `approved`, `user_id`, `rating`, `content_type`, and `comment`.

## Homepage refresh and introduction video

The homepage now follows a clearer visitor journey: hero and video teaser, live sessions, upcoming sessions, podcasts, ended sessions, a three-step “how it works” section, and the About/video area. The existing navy-and-yellow brand palette is retained. The live-session Join Live button continues to open the saved external meeting URL in a new tab; no video call is embedded in this site.

A 55-second English introductory motion-graphics video is included at `public/mac-talk-intro.mp4`. It uses synthesized narration and explains the public viewing flow, external live links, podcasts, ratings/comments, and student community. The player appears in the About section, while the hero and quick-intro strip link visitors directly to it. The video script and scene plan are in `docs/mac-talk-intro-video-script.md`.

To replace the narration with a student-recorded voice, keep the video dimensions and scene timings, then replace `public/mac-talk-intro.mp4` with the revised MP4. The poster image is `public/video-assets/mac-talk-intro-poster.jpg`.

## December 2026 visual refresh

- The homepage has a complete visual restyle while retaining the existing navy/yellow brand colors and existing Supabase-driven live, upcoming, ended-live, podcast, account, rating, and comment behavior.
- The class identity is shown as **Georgia Math** and the footer credit remains **Created by Yassine**.
- The live section wording is: **“Sign in only when you want to leave a rating or comment.”** It does not claim that reviewing/viewing is open to everyone.
- The introduction video is included at `public/mac-talk-intro.mp4` and is displayed in both the hero entry point and About section.
- The Contact Us popup follows the form structure and Formspree submission flow from the supplied `login (1).html`, using the same endpoint `https://formspree.io/f/xzedlgrg`. It submits name, email, message, and `_subject`; it does not write to Supabase or message an administrator through the site's database.

Run locally with `npm.cmd install` and `npm.cmd run dev` on Windows. A package installation/build could not be completed in this environment because the dependency installation timed out, so run `npm.cmd run build` locally before deployment.


## Live-audio podcast catalogue (December 2026)

The homepage now links to a separate `/podcasts` experience. The library uses a selected-podcast feature panel on the left and a searchable/filterable podcast list on the right. Each show has a dynamic URL at `/podcasts/[slug]`. This catalogue describes live audio podcast series; it does not use `podcast_episodes` recordings as podcast shows or add a recorded-video player.

Before using the new page, run `supabase/podcast-shows.sql` in the Supabase SQL Editor. It creates `public.podcast_shows` and owner/public RLS policies. Add podcast show rows with `is_published = true` to make them appear. `live_session_id` can reference the UUID of a row in the existing `live_sessions` table; the page reads its live status, scheduled time, and `join_url`. Cover images should be supplied as public image URLs. The current migration intentionally does not assume the shape of the existing live-session table or grant administrative access based on an unknown role schema.
