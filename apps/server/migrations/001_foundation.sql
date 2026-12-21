-- B1 foundation: migration tracking is created by the runner.
-- Server metadata used for schema/version handshakes with clients.

CREATE TABLE IF NOT EXISTS server_meta (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO server_meta (key, value)
VALUES ('schema', '{"version": 1}'::jsonb)
ON CONFLICT (key) DO NOTHING;
