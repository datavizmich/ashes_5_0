# Cricket Archive and Selection Debate

Feature branch: `feature/cricket-archive-selection-debate`.
Launch date: **18 December 2026 UTC**, as requested by the owner. Keep this date fixed after release.

## Preview

Run `npm run db:migrate:local`, then `npm run dev -- --ip 127.0.0.1 --port 8788`.
Open http://127.0.0.1:8788. Local voting writes only to the local D1 database in `/tmp/ashes-5-0-wrangler`.

The homepage retains the existing daily games, records, streak podium, drafts and navigation. New feature styles are scoped to `.retention-grid`, with locally bundled fonts and licences. The two cards appear below the daily games and stack on phones. Prototype date controls, demo games, mock results and event export tools are omitted.

## Data and API

- `site/data/cricket-questions.js`: the supplied 200-question JSON content, unchanged, exported as a module.
- `site/data/selection-debates.js`: 50 prompts in daily order, starting with the six supplied prompts. The rotation covers Tests, ODIs and T20s, including women's ODIs and T20s.
- `site/shared/retention.js`: immutable ID schedule, UTC rotation and validated browser persistence.
- `site/shared/retention-markup.js`, `site/ui/retention.js`, `site/retention.css`: homepage markup, interactions and scoped prototype styling.
- `functions/api/selection-debate.js`: GET restores the current choice; POST validates today's date, debate and choice. Uses the existing anonymous daily participant ID.
- `migrations/0006_selection_debate.sql`: adds one table, with a composite primary key on date, debate and participant. Idempotent upserts and transactional result reads prevent duplicate increments. Results contain no participant IDs. Percentages are rounded once with the second option as the complement.

Question discoveries use `ashes50.archive.v1` in localStorage and remain available permanently. Stable IDs preserve discoveries across editorial changes. Keep scheduled slots fixed; any future schedule extension must preserve published assignments.

Vote results are hidden until the person has voted. Backend failures show an unavailable/retry state. Anonymous browser identity is consistent with the existing games; clearing storage or using another browser creates a different identity. It is not an authenticated one-person guarantee.

Uses existing `trackEvent` analytics and visibility-based exposure events, without introducing another tracker. No feature flag framework exists in the current app.

## Validation and release

`npm test` covers the original games plus schedule/schema checks, UTC boundaries, discovery recovery, actual SQLite upserts/tallies, concurrent submissions, invalid/stale votes, cross-origin writes and unavailable storage.

The supplied Python validator confirms all 200 records. Browser review covers answering/reloading, archive filtering and pagination, voting/changing a pick, and mobile overflow.

Before deployment, review the local preview. Production requires applying migration 0006 to the production D1 database before publishing the feature branch. No production database or deployment has been changed by this implementation.
