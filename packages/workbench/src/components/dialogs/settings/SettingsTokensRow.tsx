'use client';

import { ButtonContent, buttonClassName } from '@liveworkspace/ui';
import {
  SettingsRowShell,
  SettingsSharedGlyph,
  useAccountTokensInPlace,
} from '@liveworkspace/settings-ui';
import type { ComponentProps, ReactNode } from 'react';
import { manageTokensUrl } from '../../../lib/auth-config';
import { SettingsSignInLink } from './SettingsSignInLink';
import { SettingsTokenPairings, type PairingWords } from './SettingsTokenPairings';

type RowShell = ComponentProps<typeof SettingsRowShell>['row'];

/** What an editor binds once, at module scope: each is asked for, so an editor that leaves one out does not compile. */
export type SettingsTokensRowConfig = {
  useAccountBootstrap: () => {
    authLoaded: boolean;
    isSignedIn: boolean | undefined;
    accountUserId: string | null | undefined;
  };
  useWorkbenchPairings: (
    ownerId: string | null,
    options: { enabled: boolean },
  ) => {
    list: ComponentProps<typeof SettingsTokenPairings>['pairings'];
    unpair: (id: string) => Promise<unknown>;
  };
  // The time the rows' ages are told from, kept moving.
  useRelativeNow: () => number;
  // The product's own help on connecting an AI tool.
  guideLink: ReactNode;
  pairingWords: PairingWords;
};

// The API Tokens category's one row (each product's docs/specs/015-api/public-api-and-tokens.md#36-management-the-settings-dialogs-api-tokens-category).
// API tokens are the liveworkspace account's (liveworkspace/docs/specs/003-accounts/accounts.md "API tokens"): one token
// works on every app's API and MCP server. Signed in with the Account section, they are made, listed and revoked
// right above this row (the shared panel's API Tokens); where there is none (an editor without liveworkspace
// accounts), this row links to liveworkspace.app. Workbenches paired through a token stay this app's, so they
// are listed here with Unpair. Tokens are signed-in only, so a guest gets the reason and a way to
// sign in.
export function createSettingsTokensRow(config: SettingsTokensRowConfig) {
  return function SettingsTokensRow({ row }: { row: RowShell }) {
    const { authLoaded, accountUserId, isSignedIn } = config.useAccountBootstrap();
    // Under the Account section's own API Tokens, which makes and revokes them right above: no way elsewhere.
    const inPlace = useAccountTokensInPlace();
    const enabled = Boolean(isSignedIn && accountUserId);
    const pairings = config.useWorkbenchPairings(accountUserId ?? null, { enabled });
    const now = config.useRelativeNow();

    return (
      <SettingsRowShell
        row={row}
        leading={
          // The key tile heads the row: muted until signed in.
          <span
            aria-hidden
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              authLoaded && !enabled
                ? 'bg-slate-100 text-slate-400 dark:bg-slate-700 dark:text-slate-400'
                : 'bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow-sm shadow-slate-900/20 dark:from-slate-500 dark:to-slate-700'
            }`}
          >
            <SettingsSharedGlyph id="tokens" />
          </span>
        }
        descriptionContent={
          authLoaded && !enabled ? (
            <>
              Sign in to create API tokens.
              <SettingsSignInLink />
            </>
          ) : undefined
        }
      >
        {!authLoaded || !enabled ? null : (
          <div className="flex flex-col gap-3">
            {inPlace ? null : (
              <>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Your API tokens belong to your liveworkspace account, so one token works in every
                  liveworkspace app. Make, see and revoke them on liveworkspace.app.
                </p>
                <a
                  href={manageTokensUrl}
                  className={buttonClassName({ size: 'sm', className: 'w-fit shadow-sm' })}
                >
                  <ButtonContent>Manage API Tokens</ButtonContent>
                </a>
              </>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Connecting Claude or another AI tool? It creates its own token when you approve it.{' '}
              {config.guideLink}
            </p>
            <SettingsTokenPairings
              words={config.pairingWords}
              pairings={pairings.list}
              now={now}
              onUnpair={(id) => void pairings.unpair(id)}
            />
          </div>
        )}
      </SettingsRowShell>
    );
  };
}
