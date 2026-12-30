CREATE TABLE IF NOT EXISTS daily_question_answers (
  answer_date TEXT NOT NULL,
  question_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  choice INTEGER NOT NULL CHECK (choice IN (0, 1, 2)),
  PRIMARY KEY (answer_date, question_id, participant_id)
);
