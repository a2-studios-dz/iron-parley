-- B8 redeem codes.
-- Only a keyed hash of the code is stored. The plaintext list never enters the
-- database, the repo or the logs. One redemption per (code, account) is the
-- primary key, so concurrent double-submits can grant at most once.

CREATE TABLE IF NOT EXISTS redeem_codes (
  id uuid PRIMARY KEY,
  code_hash text NOT NULL UNIQUE,
  gems integer NOT NULL CHECK (gems > 0 AND gems <= 100000),
  label text,
  expires_at timestamptz,
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS redeem_redemptions (
  code_id uuid NOT NULL REFERENCES redeem_codes(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  gems integer NOT NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (code_id, account_id)
);

CREATE INDEX IF NOT EXISTS redeem_redemptions_account_idx
  ON redeem_redemptions (account_id, redeemed_at DESC);

-- Audit trail without plaintext: a keyed fingerprint prefix at most.
CREATE TABLE IF NOT EXISTS redeem_attempts (
  id uuid PRIMARY KEY,
  account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  code_fingerprint text,
  outcome text NOT NULL CHECK (
    outcome IN ('granted', 'already-redeemed', 'invalid-code', 'code-expired', 'code-disabled', 'rate-limited')
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS redeem_attempts_account_idx
  ON redeem_attempts (account_id, created_at DESC);
