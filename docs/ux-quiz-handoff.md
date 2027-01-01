# Ashes 5-0 experience update

## Draft and result interface

Ashes Daily, World Cup Daily, and all full drafts use a compact header and a shared confirmation control. Selecting a player opens the eligible positions beside the Lock Pick button. On small screens, the confirmation sits at the bottom of the viewport and the XI opens on demand. The final pick moves focus to the Play or Create invite action. Display names remain optional and the game keeps using the existing participant, name and attempt storage keys.

Daily results place the completed worm, innings and leading performances before the personal result and sharing controls on mobile. Desktop places these actions beside the match summary. Scorecards, leaderboards, community selections and team ratings open on demand. Completed series and tournaments keep earlier matches in expandable rows. The match engines and animation timings use the existing scoring logic.

## Daily friend links

Beat my result shares the URL for the exact Ashes Daily or World Cup Daily result. A recipient with a completed ranked attempt for the same date sees their existing result when they open the invite. After both players have completed the challenge, the comparison shows both margins, ratings, innings totals and XIs. Runs, wickets and draws are shown in their original units.

Invites opened after midnight UTC allow people who have already completed that challenge to compare. A new recipient sees an expiry message and a link to today’s daily. Historical squad configurations are generated from the current dataset, so invites do not start a new historical replay. Existing shared comparison links still resolve. An invite does not create an attempt, and replaying the worm does not submit a result.

## Cricket quiz

- `/cricket-quiz` serves today’s Mystery Cricketer clue and choices in the initial HTML. It uses the same answer and community vote as the homepage.
- `/cricket-quiz/archive` serves published clues, competition and difficulty filters, search and pagination in the initial HTML.
- Archive answers are revealed after guessing. Historical attempts and accuracy are stored locally in this browser. They do not submit votes or change cricket streaks.
- The current question stays out of the historical archive even after the editorial schedule cycles. Quiz pages have canonical and social metadata and appear in the sitemap.

## Database and API

Apply `0009_daily_result_invites.sql` to the Pages D1 binding before deploying the updated site. It adds `daily_result_invites`, with a random share token and a unique reference to each shared attempt. The migration preserves existing attempt and result rows.

| Endpoint | Behaviour |
| --- | --- |
| `POST /api/daily/invite` | Returns a stable share token to the owner of a completed visible ranked result. |
| `GET /api/daily/comparison?id=…` | Resolves a new token or an existing link into the public invite summary. |
| `POST /api/daily/comparison` | Returns both result summaries and XIs once the recipient has completed the same ranked daily. |
| `GET /api/daily/share-recap?…&activities=1` | Includes today’s personal activity state for the next-game recommendation. |
| `POST /api/cricket-archive` | Reveals the answer and source for a previously published question. Uses no database writes. |

## Verification

Run `npm test` for the Node suites. The Chromium acceptance script expects the Pages server at `http://localhost:8788` with the local migrations applied. The script blocks external requests and writes test games to local D1. Provide Playwright through the installed `playwright` package or set `PLAYWRIGHT_MODULE` to an existing Playwright installation. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` if using an existing Chromium binary.

```sh
npm run db:migrate:local
npm run dev
node scripts/check-ux.cjs
```

The acceptance run covered both daily formats at 320, 375, 390, 430, 768, 1024 and 1440 px, including a touch-enabled phone context. It exercised draft resume, final-pick focus, skip and replay, local sharing, separate-context comparison, existing completed recipients, expiry, the three full drafts, the full-XI friend invite, shared quiz state and archive filtering and scoring. The native share test captured the browser share payload with a stub. Screenshots and Chromium navigation measurements are in `artifacts/ux-review`.

## Deployment

Apply migration 0009 using the production project’s existing D1 migration workflow, then deploy the three commits through the current Pages workflow. After deploying, check both quiz URLs and submit the updated `/sitemap.xml` in Google Search Console. URL Inspection can confirm that the quiz and archive are accessible and use the canonical production URLs.
