# TravelBharat backend — setup

This replaces the old localStorage-only admin demo with a real Postgres +
Express backend. `admin.html`, `admin.js`, `suggest.js` now all talk to it
over the network; nothing is stored in the browser anymore.

## 1. Install Postgres & create a database
Any Postgres 13+ works (local install, Docker, or a hosted one like
Supabase/Render/Railway/Neon). Then:
```
createdb travelbharat
```

## 2. Configure environment
```
cp .env.example .env
```
Fill in `DATABASE_URL` and generate a `JWT_SECRET`:
```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
If your Postgres is local and has no SSL set up, set `PGSSL=false`.

## 3. Install dependencies
```
npm install
```

## 4. Load the schema, seed data, and set your password
```
psql "$DATABASE_URL" -f schema.sql
npm run seed              # loads all 36 states + 360 attractions from data.js
npm run create-admin travelbharat2026    # or your own password (min 8 chars)
```

## 5. Run it
```
npm start          # or: npm run dev  (auto-restarts on changes)
```
This serves the whole site (index.html, admin.html, etc.) *and* the API
from one process at `http://localhost:3000`. Visit `/admin.html` and log
in with the password you set in step 4.

## What changed vs. the old localStorage version
- **admin.js** is now a thin API client (`fetch` calls to `/api/...`)
  instead of reading/writing `localStorage`. Function names are the same
  (`getEffectiveStates`, `upsertState`, `approveSubmission`, etc.) so the
  UI logic mostly carried over — they're just `async` now.
- **admin-ui.js** had two half-finished, conflicting implementations mixed
  together (one expecting `#loginScreen`/`#dashboard`, another appended
  further down expecting `#tab-content` and calling an undefined
  `checkAuthAndRender()`). It's now one consistent async version.
- **admin.html** was rebuilt to match the ids `admin-ui.js` actually uses
  (login gate, tabs, modals, stat counters).
- **suggest.js** posts straight to `/api/submissions` and populates the
  state dropdown from `/api/destinations`, so it no longer needs to load
  the 480KB `data.js` bundle just to read state names.
- The **"New" badge** / override-vs-original distinction from the old
  localStorage demo is gone — the database is just the single source of
  truth now, so everything is equally "real".
- Attractions are now identified by a stable database `id` instead of
  their array index, so edits/deletes can't silently hit the wrong item
  after a reorder.

## Public site (index.html, script.js)
These still read from the static `data.js` bundle and are untouched —
I didn't want to risk breaking your enriched `script_final.js` rendering
logic in the same pass. If/when you want the public map itself to read
live from Postgres instead of the bundled `data.js`, the `GET /api/destinations`
endpoint already returns data in the exact same shape as `STATE_DATA`, so
it's a small swap in `script.js`. Otherwise, use **Export data.js** in the
admin panel any time to download a fresh bundle after editing content, and
redeploy it over the old `data.js`.

## API reference
| Method | Path                                          | Auth   | Purpose |
|---|---|---|---|
| POST | `/api/auth/login`                              | —      | `{ password }` → sets session cookie |
| POST | `/api/auth/logout`                             | —      | clears session cookie |
| GET  | `/api/auth/me`                                 | —      | `{ authed, username }` |
| GET  | `/api/destinations`                            | —      | all destinations, `STATE_DATA`-shaped |
| GET  | `/api/destinations/:id`                        | —      | one destination |
| POST | `/api/destinations`                            | admin  | create destination |
| PUT  | `/api/destinations/:id`                        | admin  | update destination fields |
| DELETE | `/api/destinations/:id`                      | admin  | delete destination + its attractions |
| POST | `/api/destinations/:id/attractions`            | admin  | add attraction |
| PUT  | `/api/destinations/:id/attractions/:attrId`    | admin  | update attraction |
| DELETE | `/api/destinations/:id/attractions/:attrId`  | admin  | delete attraction |
| POST | `/api/submissions`                             | —      | public "suggest a place" |
| GET  | `/api/submissions?status=pending`               | admin  | list submissions |
| POST | `/api/submissions/:id/approve`                 | admin  | publish as a verified attraction |
| POST | `/api/submissions/:id/reject`                  | admin  | reject with optional note |
| GET  | `/api/admin/stats`                             | admin  | destination/attraction/pending counts |
| GET  | `/api/admin/audit`                             | admin  | recent activity log |
| GET  | `/api/admin/export`                            | admin  | downloads a fresh `data.js` |

I ran this locally end-to-end (schema → seed → create-admin → login →
create/approve/export) against a real Postgres instance before handing it
over — all of it worked.
