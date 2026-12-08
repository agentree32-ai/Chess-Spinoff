# MateIQ — notes for Claude

## Workflow rules from the owner
- After every change to the project, rebuild the site and **commit and push to GitHub straight away**, without waiting to be asked.
- After each change, also tell the owner what (if anything) they must do by hand: Netlify deploy, Supabase SQL migrations or Edge Functions, Brevo settings.

## Build
- `src/*` is concatenated in the order listed in `build.ps1` into `MateIQ.html` and `dist/index.html` (plus `dist/_redirects`). Rebuild both after editing anything in `src/`.
- `MateIQ-netlify.zip` = `dist/index.html` + `dist/_redirects`, for manual Netlify uploads. Rebuild it with the site.
- All app scripts share one global scope: check a new top-level function name is not already used (a duplicate silently replaces the earlier one).

## Horror creatures
- The creature rules live in `src/05d_crcore.js` and are shared with the server: after editing that file, run `node tools/sync-core.mjs` so `supabase/functions/game-action/index.ts` gets the same copy (then the Edge Function must be redeployed).
