CREATE INDEX IF NOT EXISTS idx_sessions_user_long
  ON focus_sessions(user_id, start_time)
  WHERE duration > 172800;
