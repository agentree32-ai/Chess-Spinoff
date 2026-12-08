# MateIQ Online — implementation plan and setup guide

## How the project works today

* `src/*` are concatenated by `build.ps1` into one self-contained page (`MateIQ.html`):
  CSS + SVG pieces + HTML shell, Stockfish WASM (Worker → main thread → "MateIQ Lite" fallback),
  chess.js 0.10.3 from cdnjs, then the app modules (core, game/review, theme, settings,
  puzzles/archive, views).
* Everything is client-side and stored in `localStorage` (`prof`, `cset`, `garc`, `pzs`, …).
* Views are switched with `show(v)` (`home`, `bots`, `puzzles`, `learn`, `analysis`, `archive`, …).
  There is no URL routing, so invitation links use a query string (`?join=CODE`).

## Architecture

| Concern | Choice | Why |
|---|---|---|
| Hosting | Static files on Netlify (`dist/`), no build command | No server process needed |
| Client library | `@supabase/supabase-js@2` (official) from jsDelivr | Works in a single static page |
| Public config | Project URL + **publishable** key in the page | Designed to be public; RLS protects data |
| Privileged work | Supabase Edge Functions using the service-role key from Supabase's own secrets | The secret key never reaches the browser |
| Email accounts | Supabase Auth email+password, email confirmation, password recovery | Native |
| Username-only accounts | Edge Function creates a real Supabase Auth user with an internal address `<username>@users.mateiq.invalid` (`.invalid` is reserved by RFC 2606 and can never receive mail). Login = normal `signInWithPassword` with that address. | Passwords are hashed by Supabase Auth, sessions are ordinary Supabase sessions, nothing custom stores passwords |
| Impersonation guard | A database trigger refuses any account on the reserved domain unless the Edge Function issued a one-time signup ticket for it; another trigger blocks changing an email to that domain | Nobody can register `alice@users.mateiq.invalid` through the public sign-up API |
| Guests | Supabase anonymous sign-in, profile `Guest_xxxxxx`, kind `guest` | Temporary identity that can still play online; never converted silently |
| Sessions | supabase-js `persistSession` + `autoRefreshToken` (refresh token in `localStorage`, never the password) | Stay logged in across restarts |
| Multiplayer state | `games` table, updated only by the `game-action` Edge Function | Clients can read but never write games |
| Move validation | Edge Function replays the game with chess.js and checks turn, legality, ply and clock; the write is a compare-and-set on `ply` (`update … where ply = expected`) | Rejects illegal, duplicate, wrong-turn and simultaneous moves |
| Sync | Supabase Realtime `postgres_changes` on the player's game row (RLS-filtered) + Presence for online/opponent-connected | Both players see the same authoritative row |
| Fairness | Engine, hints, eval bar, arrows-from-engine and premove assistance off during online games; review after the game | Requirement 6 |

## Stages

1. **Supabase setup** — client wiring, migration `0001_profiles.sql` (profiles, stats, username rules, RLS), Netlify output.
2. **Authentication** — welcome screen (Log in / Create account / Continue as Guest), email + username sign-up, login, recovery, persistent sessions, logout and account switching, `auth-username` Edge Function.
3. **Multiplayer** — migration `0002_multiplayer.sql`, `game-action` Edge Function (create/join/move/resign/draw/timeout/rematch), lobby, waiting screen, invitation links, realtime sync, reconnection.
4. **Extras** — game history, profiles page, statistics, draw offers, rematches, clocks.
5. **Testing** — two browsers (one normal, one private window), invalid / duplicate / simultaneous moves, reconnection, endings, persistence.

## Manual configuration

### Stage 1 — run the database migration

1. Open <https://supabase.com/dashboard/project/qzgovhutdbtdujjtnaym/sql/new> (SQL Editor → New query).
2. Paste the whole of `supabase/migrations/0001_profiles.sql` and press **Run**. It should say *Success. No rows returned*.
3. Check: **Table Editor** shows `profiles` and `player_stats`, each with a green **RLS enabled** label.

### Stage 1 — auth settings (dashboard)

* **Authentication → Sign In / Providers → Email**: keep *Enable email provider* and *Confirm email* on.
  Set *Minimum password length* to **8** and *Password requirements* to **Lowercase, uppercase letters and digits**
  (Authentication → Providers → Email, or Authentication → Policies depending on dashboard version).
* **Authentication → Sign In / Providers → "Allow anonymous sign-ins"**: turn **on** (needed for guests in Stage 2).
* **Authentication → URL Configuration**: *Site URL* = `https://mateiq.netlify.app`;
  *Redirect URLs*: `https://mateiq.netlify.app/**`, `http://localhost:8765/**` and `http://127.0.0.1:8765/**`.

### Stage 2 — username accounts (Edge Function)

1. SQL Editor → New query → paste `supabase/migrations/0002_auth.sql` → **Run** (expect *Success*).
2. Left bar → **Edge Functions** → **Deploy a new function** → **Via Editor**.
3. Name it exactly `auth-username`, replace the sample code with all of
   `supabase/functions/auth-username/index.ts`, click **Deploy function**.
4. Open the function → **Details** (or its settings) → turn **off** *Verify JWT* / *Enforce JWT verification* → **Save**.
   (People who call it are not logged in yet. The function does its own validation and rate limiting.)
5. Nothing to add under Secrets: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically.

### Stage 2 — email delivery (needed for email sign-up and password reset)

Supabase's built-in email sender only delivers to members of your Supabase team and only a few emails an hour.
For real players, add an SMTP provider (e.g. Resend, Brevo or Postmark free tiers):
**Authentication → Emails → SMTP Settings → Enable custom SMTP**, then enter the provider's host, port,
username, password and a sender address on a domain you've verified with that provider.

### Stage 3 — online multiplayer

1. SQL Editor → new tab → paste `supabase/migrations/0004_multiplayer.sql` → **Run**.
2. Edge Functions → **Deploy a new function → Via Editor** → name `game-action` → paste
   `supabase/functions/game-action/index.ts` → **Deploy** → turn **off** *Verify JWT* → Save.
   (The function checks the player's session itself.)
3. **Database → Publications → supabase_realtime**: `games` should be switched on (the migration does this).
4. Netlify: deploy the new `MateIQ-netlify.zip`.

Rules the server enforces: legal moves only, correct turn, expected ply (no duplicates or
simultaneous moves), clocks measured with the database clock (clocks start after both first moves,
increment from move 1), FIDE timeout vs insufficient material, abort only before both have moved,
abandonment claim after 5 minutes in games without a clock, invitations expire after 24 hours,
one open invitation per player. Games between two registered players are rated (Elo, K=40 for the
first 10 games, then 20). Bot games never change ratings.

### Stage 4 — profiles, history, housekeeping

1. SQL Editor → new tab → paste `supabase/migrations/0005_cleanup.sql` → **Run**.
   It enables the `pg_cron` extension and schedules a nightly cleanup (03:23 UTC). If Supabase
   says pg_cron isn't available, enable it under **Database → Extensions → pg_cron**, then run the file again.
2. Netlify: deploy the new `MateIQ-netlify.zip`.

What runs nightly (`public.cleanup_mateiq()`): guest accounts unused for 7 days are deleted (never
while in a running game); invitations older than 24 h are cancelled; games nobody has touched for
3 days are aborted; old rate-limit records are trimmed. Deleting any account keeps the other
player's finished games (the names are stored on the game).

### Stage 5 — test results (live project)

* Automated suite with real clients against the live project: 64 passed (accounts and session restore,
  logout revoking the refresh token, RLS, server-only functions, rooms, legality, wrong turn, duplicates,
  8 simultaneous moves → exactly 1 accepted, realtime, reconnection, draws, resign, abort, rematch,
  checkmate, stalemate, repetition, castling, en passant, under-promotion, clock and timeout, statistics).
  The one failing check (presence) was a fault in the test; presence verified separately.
* Two-player UI test: real browser vs a separate live client — create/join by code and by link,
  click-to-move, live updates, opponent dot, engine lock, reload mid-game, dropped connection,
  draw offer/decline, resignation, rematch with colour swap, checkmate, Game Review from the popup, mobile.
* Fixed during Stage 5: waiting-room creator couldn't resync after a reload (server), dead live
  channel not rebuilt after a connection drop, "Welcome" toast on every page load.
  **Redeploy `game-action`** (paste the new `supabase/functions/game-action/index.ts`).

### Netlify

* The site is in `dist/` (built by `build.ps1`): `index.html`, `_redirects`.
* Drag-and-drop: Netlify → **Add new site → Deploy manually** → drop the `dist` folder.
* Git-based: base directory `mateiq`, build command *(empty)*, publish directory `dist` (also set in `netlify.toml`).
* No environment variables are needed on Netlify: the page only contains the public URL and publishable key.
  The service-role key lives only in Supabase (Edge Functions get `SUPABASE_SERVICE_ROLE_KEY` automatically).
