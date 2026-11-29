CREATE INDEX IF NOT EXISTS idx_daily_ranked_participant_history
ON daily_attempts(participant_id, completed_at)
WHERE attempt_mode = 'ranked' AND simulation_complete = 1;
