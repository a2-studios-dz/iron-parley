-- B5 live ops: contracts, cosmetics, entitlements, War Ledger, payment events.

CREATE TABLE IF NOT EXISTS player_contracts (
  player_key text NOT NULL,
  week text NOT NULL,
  contract_id text NOT NULL,
  progress integer NOT NULL DEFAULT 0,
  claimed_at timestamptz,
  PRIMARY KEY (player_key, week, contract_id)
);

CREATE TABLE IF NOT EXISTS cosmetic_inventory (
  player_key text NOT NULL,
  item_id text NOT NULL,
  source text NOT NULL DEFAULT 'grant',
  acquired_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_key, item_id)
);

CREATE TABLE IF NOT EXISTS player_cosmetics (
  player_key text NOT NULL,
  slot text NOT NULL,
  item_id text NOT NULL,
  PRIMARY KEY (player_key, slot)
);

CREATE TABLE IF NOT EXISTS player_entitlements (
  id uuid PRIMARY KEY,
  player_key text NOT NULL,
  sku text NOT NULL,
  provider text NOT NULL,
  provider_ref text NOT NULL UNIQUE,
  granted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS war_ledger (
  player_key text PRIMARY KEY,
  xp integer NOT NULL DEFAULT 0,
  claimed_tiers jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payment_events (
  id text PRIMARY KEY,
  provider text NOT NULL,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
