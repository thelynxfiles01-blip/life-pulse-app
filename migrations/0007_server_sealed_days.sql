CREATE TABLE IF NOT EXISTS user_seals (
  user_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  timezone TEXT NOT NULL,
  sealed_at TEXT NOT NULL,
  local_time TEXT NOT NULL,
  life_pulse_day_number INTEGER NOT NULL CHECK (life_pulse_day_number >= 1),
  progress_json TEXT NOT NULL,
  PRIMARY KEY (user_id, local_date)
);

CREATE INDEX IF NOT EXISTS user_seals_user_sealed_idx
  ON user_seals(user_id, sealed_at);
