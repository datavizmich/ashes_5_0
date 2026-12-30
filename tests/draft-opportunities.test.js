import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

import { validateSoloTeamPayload } from "../functions/_lib/validation.js";
import { onRequestPost } from "../functions/api/teams/solo.js";
import { TEAM_DATA_VERSION } from "../site/shared/ashes-core.js";

const pickOrder = [5, 0, 1, 2, 3, 4, 6, 7, 8, 9, 10];

function teamPayload(competition, mode, submissionKey = `draft-${competition}-${mode}`) {
  const [squad, playerIndexes] = competition === "ashes"
    ? ["eng-2005", [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]]
    : ["aus-2023wc", [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11]];
  return {
    team: {
      submissionKey,
      competition,
      mode,
      lineupPlayerIds: playerIndexes.map(index => `${squad}:${index}`),
      dataVersion: TEAM_DATA_VERSION,
    },
    pickOrder,
  };
}

test("the eligible options follow the actual draft order and shrink as roles fill", () => {
  for (const [competition, passedOver] of [["ashes", "paul-collingwood"], ["worldcup", "marcus-stoinis"]]) {
    const { team } = validateSoloTeamPayload(teamPayload(competition, "classic"));
    const picks = team.draftPickOpportunities;
    assert.deepEqual(picks.map(pick => pick.slotIndex), pickOrder);
    const keeper = team.lineup[5].stableId;
    assert.ok(picks[0].eligiblePlayerIds.includes(keeper));
    assert.ok(picks.slice(1).every(pick => !pick.eligiblePlayerIds.includes(keeper)));

    const allRounderPick = picks.findIndex(pick => pick.slotIndex === 6);
    assert.ok(picks[allRounderPick].eligiblePlayerIds.includes(passedOver));
    assert.ok(picks.slice(allRounderPick + 1).every(pick => !pick.eligiblePlayerIds.includes(passedOver)));
    assert.deepEqual(picks.at(-1).eligiblePlayerIds, [team.lineup[10].stableId]);
    assert.ok(picks.every(pick => pick.eligiblePlayerIds.includes(team.lineup[pick.slotIndex].stableId)));
  }
});

test("incomplete, repeated, or invalid pick orders cannot produce opportunity data", () => {
  const payload = teamPayload("ashes", "memory");
  for (const order of [pickOrder.slice(1), pickOrder.map(() => 5), [-1, ...pickOrder.slice(1)]]) {
    assert.throws(() => validateSoloTeamPayload({ ...payload, pickOrder: order }), /Draft pick order/u);
  }
});

test("solo submissions save opportunities once, preserve the mode, and accept older payloads", async t => {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  for (const migration of ["0001_initial_schema", "0004_world_cup_support", "0008_draft_pick_opportunities"]) {
    sql.exec(readFileSync(new URL(`../migrations/${migration}.sql`, import.meta.url), "utf8"));
  }
  const DB = {
    prepare(query) {
      return { bind: (...values) => ({ query, values, first: async () => sql.prepare(query).get(...values) }) };
    },
    async batch(statements) {
      sql.exec("BEGIN");
      try {
        for (const { query, values } of statements) sql.prepare(query).run(...values);
        sql.exec("COMMIT");
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };

  const send = payload => onRequestPost({
    env: { DB },
    request: new Request("http://localhost/api/teams/solo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  });
  const classic = teamPayload("ashes", "classic");
  const memory = teamPayload("ashes", "memory");
  const legacy = { team: { ...classic.team, submissionKey: "draft-legacy-1" } };
  for (const payload of [classic, memory, classic, legacy]) {
    const response = await send(payload);
    assert.equal(response.status, 200, await response.text());
  }

  const stored = sql.prepare(`
    SELECT t.mode, d.picks_json
    FROM draft_pick_opportunities d JOIN teams t ON t.id = d.team_id
    ORDER BY t.mode
  `).all();
  assert.deepEqual(stored.map(row => row.mode), ["classic", "memory"]);
  assert.deepEqual(JSON.parse(stored[0].picks_json), JSON.parse(stored[1].picks_json));
  assert.equal(sql.prepare("SELECT COUNT(*) AS total FROM teams").get().total, 3);
});
