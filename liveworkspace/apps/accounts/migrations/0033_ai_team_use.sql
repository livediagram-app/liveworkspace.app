-- A member's choice in a team's work (liveworkspace/docs/specs/003-accounts/ai-keys.md "Your choice in a team's
-- work", owner 2026-12-29): whether their own AI key or built-in AI answers them in that team's work, when the team has
-- no key of its own. No row is 'own', so nothing changes for anyone until they pick. Written by hand.
--
-- No foreign key, as ai_key has none: a member's row goes in the batch that removes them (teams/members.ts), every
-- row of a team in the batch that deletes it (teams/manage.ts deleteTeamRows), and an account's with its key when it
-- closes (delete-account.ts).
CREATE TABLE ai_team_use (
  user_id TEXT    NOT NULL,
  team_id TEXT    NOT NULL,
  -- 'own': the person's own key, else built-in AI. 'built-in': built-in AI, their own key left unused there.
  source  TEXT    NOT NULL CHECK (source IN ('own', 'built-in')),
  set_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, team_id)
) WITHOUT ROWID;

CREATE INDEX ai_team_use_team ON ai_team_use (team_id);
