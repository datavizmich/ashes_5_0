import assert from "node:assert/strict";
import test from "node:test";
import { onRequestGet as ashesCurrent } from "../functions/api/daily/current.js";
import { onRequestGet as worldCupCurrent } from "../functions/api/world-cup/daily/current.js";

function statusDatabase() {
  const reads = [];
  return {
    reads,
    async batch() { return []; },
    prepare(sql) {
      const statement = {
        bind() { return statement; },
        async all() {
          if (sql.startsWith("PRAGMA table_info")) {
            const columns = ["display_name", "hidden_from_public", "hidden_reason", "hidden_at", "slot_index"];
            return { results: columns.map(name => ({ name })) };
          }
          reads.push(sql);
          throw new Error("Progress should not scan community data");
        },
        async run() {},
        async first() {
          reads.push(sql);
          return {
            id: "saved-attempt",
            attempt_mode: "ranked",
            current_roll_number: 4,
            draft_complete: 1,
            simulation_complete: 1,
            display_name: "Alex",
            result_json: null,
          };
        },
      };
      return statement;
    },
  };
}

test("daily status and draft views fetch only the participant’s ranked progress", async () => {
  for (const [path, competition, handler] of [
    ["/api/daily/current", "ashes", ashesCurrent],
    ["/api/world-cup/daily/current", "worldcup", worldCupCurrent],
  ]) {
    const DB = statusDatabase();
    for (const view of ["status", "draft"]) {
      const request = new Request(`https://ashes-5-0.co.uk${path}?view=${view}&participantId=test-participant`);
      const response = await handler({ request, env: { DB } });
      assert.equal(response.status, 200);
      const { challenge } = await response.json();
      assert.match(challenge.id, new RegExp(`^daily-${competition}-`));
      assert.deepEqual(challenge.rankedAttempt, {
        attemptId: "saved-attempt",
        draftComplete: true,
        simulationComplete: true,
        attemptMode: "ranked",
        currentRollNumber: 4,
        displayName: "Alex",
      });
      if (view === "status") {
        assert.deepEqual(Object.keys(challenge), ["id", "date", "rankedAttempt"]);
      } else {
        assert.equal(challenge.fixedPlayers.length, 7);
        assert.equal(challenge.totalRolls, 4);
        assert.ok(challenge.conditions);
        assert.equal(challenge.leaderboardPreview, undefined);
      }
    }
    assert.equal(DB.reads.length, 2);
    assert.ok(DB.reads.every(sql => sql.includes("NULL AS result_json") && sql.includes("participant_id = ?2")));
  }
});
