-- Community publishing for an organisation (liveworkspace/docs/specs/003-accounts/organisations.md "Community
-- publishing", Thomas 2026-12-30): with it on, nothing is published to the Community from the organisation's teams and
-- their posts leave it. 0 by default, so every organisation keeps publishing on. Written by hand.
ALTER TABLE organisation ADD COLUMN communityOff INTEGER NOT NULL DEFAULT 0;
