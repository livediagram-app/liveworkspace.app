-- Organisations pay for their teams (liveworkspace/docs/specs/019-subscription/subscription.md "Organisations").
-- An organisation's own subscription is its row in `subscriptions` (owner o:<organisationId>); each team it covers
-- has a row there too (owner t:<teamId>, provider `organisation`, provider_ref o:<organisationId>), mirroring it, so
-- every entitlement and meter reads a covered team as it reads one that pays itself.

-- Which teams an organisation pays for, and when its teams and seats were last read from accounts.
CREATE TABLE organisation_billing (
  -- o:<organisationId>
  organisation TEXT PRIMARY KEY,
  -- 1: every team in it, new ones included. 0: the teams in organisation_teams.
  all_teams INTEGER NOT NULL DEFAULT 1 CHECK (all_teams IN (0, 1)),
  -- The organisation's subscription state when last kept in step, so its audit log hears of each change once.
  last_state TEXT,
  synced_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;

-- The sweep keeps the organisations read longest ago in step.
CREATE INDEX organisation_billing_synced ON organisation_billing (synced_at);

-- The teams chosen one by one (Chosen teams). Read by organisation, the primary key's prefix.
CREATE TABLE organisation_teams (
  organisation TEXT NOT NULL,
  -- t:<teamId>
  team TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (organisation, team)
) WITHOUT ROWID;

-- An organisation's rows for its teams, read by the organisation.
CREATE INDEX subscriptions_organisation ON subscriptions (provider_ref) WHERE provider = 'organisation';
