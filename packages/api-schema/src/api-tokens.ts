// API tokens (docs/specs/015-api/public-api-and-tokens.md): what the api lists of a token, and what it
// says of the token a request presented. The token's own shape is @liveworkspace/api-kit/api-token's.

// Live (unrevoked, unexpired) tokens one liveworkspace account can hold. The accounts Worker counts against it, and
// every message about the cap says it from here (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens").
export const MAX_API_TOKENS_PER_ACCOUNT = 20;

// An external API credential, owner-scoped to an account. The wire
// shape NEVER carries the secret or its hash — only the public id +
// metadata shown in the management list. The plaintext is returned once,
// at creation, on a separate response field (see the /api/tokens route).
export type ApiToken = {
  id: string;
  name: string | null;
  createdAt: number;
  // Null until the token is first used to authenticate a request.
  lastUsedAt: number | null;
  // Fixed at createdAt + 6 months (docs/specs/015-api/public-api-and-tokens.md).
  expiresAt: number;
  // Read-only token (docs/specs/015-api/mcp-server.md §4.11): may only make GET/HEAD requests; the api
  // rejects its writes. Minted read-only via the MCP consent screen.
  readOnly: boolean;
  // How it was made (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens"): by hand in Settings, by an AI
  // tool's MCP connection, or by a CLI's sign-in. Absent where the answer is older than the field.
  source?: ApiTokenSource;
};

/** How a token was made: a label, not a permission. */
export const API_TOKEN_SOURCES = ['manual', 'mcp', 'cli'] as const;
export type ApiTokenSource = (typeof API_TOKEN_SOURCES)[number];

/** A requested source, or `manual` for anything else: a POST that names none is a token made by hand. */
export function apiTokenSource(value: unknown): ApiTokenSource {
  return value === 'mcp' || value === 'cli' ? value : 'manual';
}

// GET /api/tokens/current (docs/specs/015-api/blueprints/cli.md "Token self-service"): the token a request
// presented, for the CLI's `auth status`. `role` is `full` or `read-only`.
export type CurrentTokenResponse = {
  accountId: string;
  accountName: string | null;
  tokenId: string;
  tokenName: string | null;
  role: 'full' | 'read-only';
  expiresAt: number | null;
};
