-- Snap Duel Masters' leaderboard (#base-87): the board only, no ghost service.
-- Tables are prefixed `snap_` so they can live in their own database or beside
-- another game's tables without touching them. Every statement IF NOT EXISTS.
--
--   score = lifetime wins against the egg (only grows), flair = total stars.

CREATE TABLE IF NOT EXISTS snap_scores (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  score      INTEGER NOT NULL,
  flair      INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_snap_scores_rank ON snap_scores (score DESC, updated_at ASC);

CREATE TABLE IF NOT EXISTS snap_board_cache (
  id         TEXT PRIMARY KEY,
  json       TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
