# IU Football Game Watch

The current production fallback is https://iu-football-game.hatchable.site.
Keep it running until the Cloudflare Worker serves the intended GitHub commit
and passes the live browser audit. Do not delete Hatchable or use its hostname
as the new production URL.

## Develop and verify

Node 22+; the build itself has no dependencies.

    node scripts/build.mjs
    python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
    # In a separate terminal, for the browser test:
    npm install --no-save --package-lock=false playwright@1.56.1
    npx playwright install chromium
    node scripts/browser-test.mjs

Edit authoritative data under `data/` and the edition and its separate
availability record under `editions/`. The build validates player and
game records, computes the current record, snap denominators and totals, and
recalculates the forecast. Do not edit the generated `dist/` directory.
There is no server-side roster service. Prior editions are immutable; the
UCLA closeout and original forecast are at `/archive/ucla-2026.html`.

The browser audit is independent of external report retrieval. It verifies the
candidate manifest and in-page revision, six tabs, score math, snap math,
desktop fresh and returning sessions, and an emulated iPhone. A missing
external source is an editorial disclosure, not a false technical failure.
Use proposal branches, not direct pushes to production; require the browser
check in branch protection where the repository plan supports it.

## Cloudflare setup and promotion

Create only the dedicated **iu-football-game-watch** static-assets Worker in the
owner's existing Cloudflare account. Confirm Workers Free and sufficient free
build allowance in the dashboard. Authorize this GitHub repository only; leave
Wonderwide and other Workers untouched. Use the provided workers.dev hostname.
No paid bindings, services, domain purchase, or running compute is required.
Use the following Workers Builds settings:

- Root: repository root.
- Build: `node scripts/build.mjs`
- Production deployment: `npx --yes wrangler@4.173.1 deploy`
- Non-production: `npx --yes wrangler@4.173.1 versions upload`
- Production branch: `main` only, **after** the migration passed preview.
  Before the first switch, use an isolated candidate Worker or a non-production
  version; never deploy a preview to an already-serving production route.

After the candidate check, test the Cloudflare preview URL against that
commit using the workflow dispatch (or set `AUDIT_URL` and
`EXPECTED_REVISION` in a local test). Enable the main-only build, merge,
confirm the Cloudflare deployment version and check `/edition.json` and all six
tabs from the actual production URL. Set `GAME_WATCH_PRODUCTION_URL` as the
repository Actions variable once the new live host is ready. Subsequent main
pushes then wait for that exact revision and audit it. Keep one editorial
publisher; switch the existing schedule only after the live verification. It
should commit changes to a proposal branch and not write to Hatchable.

## Recovery

If the candidate fails, do not merge. Download the browser-evidence
artifact and use the failed check and screenshots to repair the proposal
branch. If something fails after publication, roll back to the last known
good Worker deployment in Cloudflare, then revert/fix the GitHub change.
If Cloudflare has never had a verified live version, keep serving the verified
Hatchable fallback. Preserve versions and logs, and report the exact
production revision. Do not run the legacy reverse-sync job: it pulled from
Hatchable and could overwrite authoritative GitHub content.

For CFP availability use the playoff feed, verify the actual dated card for
both teams, and append a material update without changing the original
article or score. Do not inherit availability from the previous opponent.
