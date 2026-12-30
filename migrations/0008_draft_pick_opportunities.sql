CREATE TABLE IF NOT EXISTS draft_pick_opportunities (
  team_id TEXT PRIMARY KEY NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  picks_json TEXT NOT NULL
);
