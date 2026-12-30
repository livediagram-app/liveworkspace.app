-- Every space pays for its members, My Work included (liveworkspace/docs/specs/019-subscription/subscription.md "Tiers
-- and limits", Work Tracker 2069), so the sweep's seat check reads every subscription that is not ended, not only a
-- team's. A stored tier of 'team' reads as Pro and is left as it is.
DROP INDEX subscriptions_seats;
CREATE INDEX subscriptions_seats ON subscriptions (seats_checked_at) WHERE state != 'ended';
