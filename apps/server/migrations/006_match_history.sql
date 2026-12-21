-- Q2: persisted PvP match history for replay.

CREATE TABLE IF NOT EXISTS pvp_matches (
  id uuid PRIMARY KEY,
  room_code text NOT NULL,
  p1_key text NOT NULL,
  p2_key text NOT NULL,
  p1_name text NOT NULL,
  p2_name text NOT NULL,
  winner text,
  reason text,
  ranked boolean NOT NULL DEFAULT false,
  events jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pvp_matches_p1_idx ON pvp_matches (p1_key, created_at DESC);
CREATE INDEX IF NOT EXISTS pvp_matches_p2_idx ON pvp_matches (p2_key, created_at DESC);
