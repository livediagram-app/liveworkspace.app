'use client';

import { useState } from 'react';
import { Chip, lucideGlyph } from '@liveworkspace/ui';
import { lucideClock } from '@liveworkspace/icons/lucide';
import { ErrorNote, Panel } from '../account-ui';
import { ConfirmAction } from '../ConfirmAction';
import { accountErrorMessage as errorMessage, formatAccountDate as formatDate } from '../errors';
import { useAccountPanelsHost } from '../host';
import type { ApiToken } from '../types';
import { idleWords, tokenIdle, type TokenIdle } from './token-idle';

const ClockGlyph = /* @__PURE__ */ lucideGlyph(lucideClock, 16);
// A flagged token's faint tint (accounts.md "API tokens": not used in 14 days), on its card or its compact row. The
// words beside it say why; the tint only draws the eye.
const IDLE_TINT =
  'bg-gradient-to-br from-amber-50 via-white to-white dark:from-amber-400/10 dark:via-slate-900 dark:to-slate-900';
// The compact list sits on whatever the page is, so its row fades to nothing.
const IDLE_ROW_TINT =
  'bg-gradient-to-r from-amber-50 to-transparent dark:from-amber-400/10 dark:to-transparent';

// The account's live API tokens, each with Revoke (Revoke now, Keep), over the panel host's request: Settings › API
// Tokens draws them as cards (TokensPanel), and an OAuth page at the token cap draws them `compact`, as one bordered
// list that scrolls past a few rows (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens"). `onRevoked`
// runs once a revoke has gone through, for the caller to read the list again and say what changed. A token not used in
// the last 14 days is flagged as worth a check (token-idle.ts), counted from when the list first drew.
export function TokenList({
  tokens,
  onRevoked,
  compact = false,
}: {
  tokens: ApiToken[];
  onRevoked: (token: ApiToken) => Promise<void> | void;
  compact?: boolean;
}) {
  // Read once, so every row agrees and a render never reads the clock.
  const [now] = useState(Date.now);
  return (
    <ul
      className={
        compact
          ? 'max-h-72 divide-y divide-slate-200 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700'
          : 'mt-4 space-y-3'
      }
    >
      {tokens.map((token) => (
        <TokenRow
          key={token.id}
          token={token}
          idle={tokenIdle(token, now)}
          onRevoked={onRevoked}
          compact={compact}
        />
      ))}
    </ul>
  );
}

function TokenRow({
  token,
  idle,
  onRevoked,
  compact,
}: {
  token: ApiToken;
  idle: TokenIdle | null;
  onRevoked: (token: ApiToken) => Promise<void> | void;
  compact: boolean;
}) {
  const { request } = useAccountPanelsHost();
  const [error, setError] = useState<string | null>(null);

  async function revoke() {
    const result = await request(`/tokens/${token.id}`, 'DELETE');
    if (result.ok) await onRevoked(token);
    else setError(result.error);
  }

  const used = token.lastUsedAt ? `Last used ${formatDate(token.lastUsedAt)}` : 'Not used yet';
  const body = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p
            className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-slate-900 dark:text-white ${compact ? 'text-sm' : ''}`}
          >
            {/* The clock and the name stay together and the name wraps, so on a phone the whole name reads and the
                Read only pill drops under it rather than squeezing it to a few letters. */}
            <span className="flex min-w-0 items-start gap-2">
              {idle && (
                <span
                  aria-hidden
                  data-token-idle
                  className={`flex shrink-0 text-amber-700 dark:text-amber-300 ${compact ? 'mt-0.5' : 'mt-1'}`}
                >
                  <ClockGlyph />
                </span>
              )}
              <bdi className="min-w-0 [overflow-wrap:anywhere]">{token.name}</bdi>
            </span>
            {token.readOnly && (
              <Chip className="bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Read only
              </Chip>
            )}
          </p>
          <p
            className={
              compact
                ? 'text-xs text-slate-500 dark:text-slate-400'
                : 'text-sm text-slate-600 dark:text-slate-400'
            }
          >
            {compact
              ? token.lastUsedAt
                ? used
                : `${used} · Made ${formatDate(token.createdAt)}`
              : `Made ${formatDate(token.createdAt)} · ${used} · Expires ${formatDate(token.expiresAt)}`}
          </p>
          {idle && (
            <p
              className={
                compact
                  ? 'text-xs font-medium text-amber-800 dark:text-amber-200'
                  : 'mt-1 text-sm text-amber-800 dark:text-amber-200'
              }
            >
              {compact
                ? `${idleWords(idle)}: worth a check.`
                : `${idleWords(idle)}. Worth a check: if nothing needs it now, revoke it.`}
            </p>
          )}
        </div>
        <ConfirmAction label="Revoke" confirmLabel="Revoke now" onConfirm={revoke} />
      </div>
      {error && <ErrorNote>{errorMessage(error)}</ErrorNote>}
    </>
  );

  return (
    <li className={compact ? `px-3 py-2.5 ${idle ? IDLE_ROW_TINT : ''}` : undefined}>
      {compact ? body : <Panel className={idle ? IDLE_TINT : ''}>{body}</Panel>}
    </li>
  );
}
