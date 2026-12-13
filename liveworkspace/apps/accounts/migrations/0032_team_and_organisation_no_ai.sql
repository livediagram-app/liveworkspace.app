-- No AI for a team or an organisation (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI for a team or an
-- organisation", owner 2026-12-13): with either on, AI is off in the team's work for everyone in it, hidden and
-- refused. 0 by default, so every team and organisation keeps AI as before. Written by hand.
ALTER TABLE team ADD COLUMN noAi INTEGER NOT NULL DEFAULT 0;
ALTER TABLE organisation ADD COLUMN noAi INTEGER NOT NULL DEFAULT 0;
