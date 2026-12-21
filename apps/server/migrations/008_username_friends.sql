-- v1.3.0 accounts by username, public #discriminator IDs, friends and duel invites.
-- Email stays nullable for older rows but is no longer used for sign-in.

ALTER TABLE accounts ADD COLUMN username text;
ALTER TABLE accounts ADD COLUMN username_key text;
ALTER TABLE accounts ADD COLUMN discriminator text;
ALTER TABLE accounts ADD COLUMN public_id text;

CREATE UNIQUE INDEX IF NOT EXISTS accounts_username_key_idx
  ON accounts (username_key) WHERE username_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_public_id_idx
  ON accounts (lower(public_id)) WHERE public_id IS NOT NULL;

-- One row per pair of accounts. pair_key is the two ids sorted and joined so
-- the same friendship can never be stored twice in opposite directions.
CREATE TABLE IF NOT EXISTS friendships (
  id uuid PRIMARY KEY,
  pair_key text NOT NULL UNIQUE,
  requester_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS friendships_requester_idx ON friendships (requester_id);
CREATE INDEX IF NOT EXISTS friendships_addressee_idx ON friendships (addressee_id);

-- Duel invitations are stored server-side (not pushed over a socket only), so
-- they survive backgrounding and are fetched again on reconnect. They expire.
CREATE TABLE IF NOT EXISTS friend_invites (
  id uuid PRIMARY KEY,
  from_account uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  to_account uuid NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  room_code text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS friend_invites_to_idx ON friend_invites (to_account, status);
CREATE INDEX IF NOT EXISTS friend_invites_from_idx ON friend_invites (from_account, status);
