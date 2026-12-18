# Mystery Cricketer and Selection Debate

Feature branch: `feature/cricket-archive-selection-debate`.
Launch date: **18 December 2026 UTC**, as requested by the owner. Keep this date fixed after release.

## Preview

Run `npm run db:migrate:local`, then `npm run dev -- --ip 127.0.0.1 --port 8788`.
Open http://127.0.0.1:8788. Local voting writes only to the local D1 database in `/tmp/ashes-5-0-wrangler`.

The homepage retains the existing daily games, records, streak podium, drafts and navigation. New feature styles are scoped to `.retention-grid`, with locally bundled fonts and licences. The two cards appear below the daily games and stack on phones. Prototype date controls, demo games, mock results and event export tools are omitted.

## Data and API

- `functions/_data/cricket-questions.js`: the supplied 200-question bank, outside the public assets.
- `functions/api/daily-question.js`: serves only the question scheduled for the current UTC date.
- `site/data/selection-debates.js`: 50 prompts in daily order, starting with the six supplied prompts. The rotation covers Tests, ODIs and T20s, including women's ODIs and T20s.
- `functions/_lib/daily-question.js` and `site/shared/retention.js`: stable question schedule, UTC rotation and browser answer persistence.
- `site/shared/retention-markup.js`, `site/ui/retention.js`, `site/retention.css`: homepage markup, interactions and scoped prototype styling.
- `functions/api/selection-debate.js`: GET restores the current choice; POST validates today's date, debate and choice. Uses the existing anonymous daily participant ID.
- `migrations/0006_selection_debate.sql`: adds one table, with a composite primary key on date, debate and participant. Idempotent upserts and transactional result reads prevent duplicate increments. Results contain no participant IDs. Percentages are rounded once with the second option as the complement.

Answers are saved in `ashes50.daily-question.v1` for the current date and question. The homepage displays one question per day. The completed daily results link to that card and the matching full draft.

Vote results are hidden until the person has voted. Backend failures show an unavailable/retry state. Anonymous browser identity is consistent with the existing games; clearing storage or using another browser creates a different identity. It is not an authenticated one-person guarantee.

Uses existing `trackEvent` analytics and visibility-based exposure events, without introducing another tracker. No feature flag framework exists in the current app.

## Validation and release

`npm test` covers the original games plus schedule/schema checks, UTC boundaries, answer recovery, actual SQLite upserts/tallies, concurrent submissions, invalid/stale votes, cross-origin writes and unavailable storage.

The supplied Python validator confirms all 200 records.

Before deployment, review the local preview. Production requires applying migration 0006 to the production D1 database before publishing the feature branch. No production database or deployment has been changed by this implementation.
