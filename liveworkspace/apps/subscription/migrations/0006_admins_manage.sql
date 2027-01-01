-- Any admin of a space may cancel what somebody's card pays for, or pay with their own instead (liveworkspace/docs/specs/
-- 019-subscription/subscription.md "What the other admins may do"). Additive only: with neither set, nothing changes.

-- From when the payer's other admins may: as they paid, for someone told by the checkout's button; a week after the email
-- for one from before. Null: they have not been told.
ALTER TABLE subscription_payers ADD COLUMN admins_from INTEGER;
-- When accounts was last asked to tell them. 0: never. The longest ago goes first.
ALTER TABLE subscription_payers ADD COLUMN admins_asked_at INTEGER NOT NULL DEFAULT 0;
CREATE INDEX subscription_payers_untold ON subscription_payers (admins_asked_at)
  WHERE admins_from IS NULL AND account IS NOT NULL AND left_at IS NULL AND replaced_at IS NULL;

-- Another admin who cancelled it, while whoever pays is still to be emailed of it. Null: nothing to send.
ALTER TABLE subscription_payers ADD COLUMN cancelled_by TEXT;
-- When that was asked for, then when the email was claimed: a request from before it sends no second one.
ALTER TABLE subscription_payers ADD COLUMN cancelled_at INTEGER;
CREATE INDEX subscription_payers_cancelled ON subscription_payers (cancelled_at) WHERE cancelled_by IS NOT NULL;
