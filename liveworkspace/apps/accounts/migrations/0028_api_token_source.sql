-- How each API token was made (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens", onboarding.md): by hand
-- in Settings (`manual`, and every token made before this), by an AI tool's MCP connection (`mcp`), or by a CLI's
-- sign-in (`cli`). A label the person's own session sets, not a permission: the first-run setup's Assistant and CLI
-- step reads it to say when each is connected. Adding a column with a constant default rewrites nothing.
ALTER TABLE api_token ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'
  CHECK (source IN ('manual', 'mcp', 'cli'));
