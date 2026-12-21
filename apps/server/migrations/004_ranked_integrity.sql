-- B4 ranked ratings, integrity reports and blocks.

CREATE TABLE IF NOT EXISTS pvp_ratings (
  player_key text NOT NULL,
  season integer NOT NULL,
  name text NOT NULL,
  rating integer NOT NULL,
  peak integer NOT NULL,
  floor integer NOT NULL DEFAULT 0,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  streak integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_key, season)
);

CREATE INDEX IF NOT EXISTS pvp_ratings_season_rating_idx ON pvp_ratings (season, rating DESC);

CREATE TABLE IF NOT EXISTS pvp_reports (
  id uuid PRIMARY KEY,
  reporter_key text NOT NULL,
  reported_key text NOT NULL,
  reason text NOT NULL,
  details text,
  match_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pvp_reports_reported_idx ON pvp_reports (reported_key, created_at DESC);

CREATE TABLE IF NOT EXISTS pvp_blocks (
  blocker_key text NOT NULL,
  blocked_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_key, blocked_key)
);

CREATE INDEX IF NOT EXISTS pvp_blocks_blocked_idx ON pvp_blocks (blocked_key);
