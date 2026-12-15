# Weekly publisher on Cloudflare

This is the release procedure for the existing IU Game Watch Weekly Publish
task, not a separate scheduled task. Keep its schedule and the project's full
editorial standards. The task runs in ChatGPT; Cloudflare hosts static files and
does not write the preview. GitHub's browser audit is not the publisher.

- Production: https://iu-football-game-watch.bjmcginnis-fb1.workers.dev/
- Account: Brian's existing Cloudflare Free account; Worker: `iu-football-game-watch`.
- Source: `on1yoneman/iu-football-game-watch`, branch `main`. The Hatchable URL is
  an archive; never deploy there or replace the existing Cloudflare Worker.
- Read the schedule and current live edition first. Exit silently outside the
  match window or when both content and release state are unchanged. For normal
  Saturday conference games target Wednesday 8:45 p.m. Indianapolis time;
  don't prepare the full Tuesday edition. Adjust for the actual kickoff and
  official reporting deadlines in other weeks. Kickoff is the hard deadline.
- Keep independent evidence for availability. Use the current competition's
  official source, not an indiscriminate Big Ten screenshot. For the CFP, use
  https://collegefootballplayoff.com/sports/2026/12/8/reports and verify the
  rendered matchup, both teams, stage, date/time and exact designations. An
  unavailable report does not fail the website or block the pregame edition.
  Add separately dated tactical updates; preserve the original forecast.
- Stage only the five static files listed in README. Test desktop fresh and
  returning, mobile fresh, all six tabs, roster links, valid snap history,
  and the quality gate. Manually deploy to the existing Worker through the
  authorized Cloudflare dashboard. No new tokens, paid features, auto-build
  triggers, DNS changes or unrelated project changes. If access needs owner
  action, keep the checked candidate and report the exact blocker once.
- Verify the public Cloudflare URL, all five live files against the candidate,
  and browser behavior before fast-forwarding main. Record the Cloudflare
  version and Git commit. Report meaningful publications, material changes or
  actionable blockers only. Keep the original publisher intact until its
  existing saved configuration has been updated and verified.
