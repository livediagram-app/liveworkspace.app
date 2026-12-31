-- Whose card pays (liveworkspace/docs/specs/019-subscription/subscription.md "Whose card pays", Work Tracker 2083).
-- Only adds: the Worker from before it reads and writes neither.

-- One row per subscription whose payer was looked for, kept after it ends: a former payer's Stripe customer stays on
-- record for refunds and the law, and is shown to nobody. Keyed by the subscription, not its owner, so a row written
-- about one is never read as another's.
CREATE TABLE subscription_payers (
  -- The provider's id for it: `provider_ref` in `subscriptions`.
  subscription TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  provider TEXT NOT NULL,
  -- The account whose card it is. Null when it could not be worked out, and why not.
  account TEXT,
  unknown_why TEXT,
  -- cus_...: the payer's own at Stripe for this owner. Null for the mock's.
  customer TEXT,
  -- When their payment began: their checkout, or for one from before that was sent, Stripe's own start of it. Null when
  -- nobody can say, never when this row was written: accounts goes by it to tell who left while they paid.
  paying_since INTEGER,
  -- When accounts was last asked how they stand, or, once they left, when the provider was last checked.
  checked_at INTEGER NOT NULL DEFAULT 0,
  -- When accounts said they had gone and the safety stop held it (src/payers/leaving.ts). Null once settled.
  held_at INTEGER,
  -- When this service learnt they had left, and when the provider confirmed nothing more can be taken.
  left_at INTEGER,
  stopped_at INTEGER,
  -- For one cancelled at once because its last month was never paid: how long Pro lasts all the same.
  pro_until INTEGER,
  -- When another person's subscription took its place, and when the provider said this one is over.
  replaced_at INTEGER,
  over_at INTEGER,
  -- o:<organisationId>: the organisation that takes the space on when this ends, so nobody is asked for a card.
  handed_to TEXT,
  -- The emails, each sent once.
  told_payer_at INTEGER,
  told_admins_at INTEGER,
  reminded_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;

-- An owner's payers, for a page and a checkout.
CREATE INDEX subscription_payers_owner ON subscription_payers (owner);
-- What a person pays for, when accounts says they may have gone.
CREATE INDEX subscription_payers_account ON subscription_payers (account) WHERE left_at IS NULL;
-- The sweep: who to ask accounts about next, what to stop or check again, and whom to tell.
CREATE INDEX subscription_payers_checked ON subscription_payers (checked_at)
  WHERE left_at IS NULL AND replaced_at IS NULL AND account IS NOT NULL;
CREATE INDEX subscription_payers_stopping ON subscription_payers (checked_at)
  WHERE left_at IS NOT NULL OR replaced_at IS NOT NULL;

-- Who started the checkout an owner has open, so it closes when they leave.
ALTER TABLE stripe_customers ADD COLUMN open_checkout_by TEXT;
