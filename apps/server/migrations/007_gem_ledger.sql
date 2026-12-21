-- B7 economy: idempotent gem intents.
-- One row per (account, client intent). The primary key is the race guarantee:
-- a retried intent can never be applied twice, even across two devices.

CREATE TABLE IF NOT EXISTS gem_ledger (
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  intent_id text NOT NULL,
  delta integer NOT NULL,
  reason text,
  applied_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, intent_id)
);

CREATE INDEX IF NOT EXISTS gem_ledger_account_idx ON gem_ledger (account_id, applied_at DESC);
