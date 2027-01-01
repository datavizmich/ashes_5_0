CREATE TABLE daily_result_invites (
  token TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL UNIQUE REFERENCES daily_attempts(id) ON DELETE CASCADE
);
