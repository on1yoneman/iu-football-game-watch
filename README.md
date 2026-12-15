# IU Football Game Watch

Live site: https://iu-football-game-watch.bjmcginnis-fb1.workers.dev

Cloudflare Workers serves the site as static assets on the Free plan. The former
Hatchable site is an unchanged archive. This repository remains the source of
record. A GitHub push by itself does not publish the site.

## Publish an edition

1. Prepare and test the five files from `public/`: `index.html`,
   `design-update.js`, `game-data.js`, `quality-gate.js`, and
   `snap-history.json`. Player names link directly to IU Athletics;
   the historical Hatchable `api/` directory is not part of the upload.
2. Use the existing Cloudflare Worker `iu-football-game-watch` to deploy
   the static assets, with no Worker script, paid add-on, or new route.
3. Compare all five served files byte-for-byte with the release candidate.
   Run `/?audit=1` on the live site, click all six tabs on desktop and mobile,
   and check snap history, roster links, returning visitors and browser errors.
4. Fast-forward `main` to the deployed source only after verifying the site.
   Record the Cloudflare version and Git commit. The GitHub audit checks the
   live site; it does not deploy it.

The historical Hatchable deployment-parity script applies only to that
archive. Do not use the legacy Hatchable publisher to release to Cloudflare.
