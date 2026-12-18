CREATE TABLE IF NOT EXISTS selection_debate_votes (
  vote_date TEXT NOT NULL,
  debate_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  choice INTEGER NOT NULL CHECK (choice IN (0, 1)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (vote_date, debate_id, participant_id)
);
