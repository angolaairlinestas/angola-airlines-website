# Angola Airlines (DTVS), a virtual airline in The Airlien Simulator

Static site, no build step. Public site: `index.html`. Admin: `/admin/`.

## Run locally
`python3 -m http.server 8000`, then open http://localhost:8000. Without Supabase the site reads `data/*.json`, and `/admin/` is a preview (localhost only, nothing saved).

## Supabase setup
`js/config.js` already holds the project URL and publishable key.
1. SQL Editor: run the files in `supabase/migrations/` in order (001 to 005), each once. Skip any you have already run.
2. Authentication: turn off public sign-ups, add your user, then run
   `insert into admins select id from auth.users where email='YOU@example.com';`
3. Sign in at `/admin/`.

## Deploy
Push to GitHub, then Settings, Pages, deploy from the main branch root.

## Not built yet
Destination photographs (upload them in Admin), extra article photos and preview, child and infant pricing.
Content supports basic Markdown: headings, bold, italics, lists, links.
The route map loads coordinates from github.com/mwgg/Airports (MIT) and tiles from CARTO.
