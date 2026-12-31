'use client';

// The Explorer's Search panel (liveworkspace/docs/specs/010-site/site.md "The Explorer", Search): the shared panel
// (@liveworkspace/explorer/search-panel) with this site's own entries, help and settings (lib/explorer/search.ts).
// ExplorerShell loads this module only when the panel first opens.

import { useEffect, useMemo } from 'react';
import {
  SearchPanel,
  type SearchPanelAskHook,
  type SearchPanelProps,
} from '@liveworkspace/explorer/search-panel';
import { useFindDoor, useSearchAskView } from '@liveworkspace/ask/search-ask';
import type { AppName } from '@liveworkspace/sites';
import { watchAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { accountApi } from '@/lib/account-api';
import { searchEntries } from '@/lib/explorer/search';
import { loadExplorerAskSend } from '@/lib/explorer/search-ask';

// Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): the panel's Ask AI mode, over the Ask
// route of the page's app, for a signed-in account; a guest's row says to sign in.
const explorerAsk =
  (signedIn: boolean): SearchPanelAskHook =>
  ({ query, count, local, index }) =>
    useSearchAskView(
      useFindDoor({ signedIn, sources: { local, index }, loadSend: loadExplorerAskSend }),
      query,
      count,
    );
const SIGNED_IN_ASK = explorerAsk(true);
const SIGNED_OUT_ASK = explorerAsk(false);

export default function ExplorerSearch({
  helpApp,
  signedIn,
  ...props
}: Omit<SearchPanelProps, 'entries'> & { helpApp: AppName | null; signedIn: boolean }) {
  const entries = useMemo(() => searchEntries(helpApp, signedIn), [helpApp, signedIn]);
  // No AI (ai-keys.md "No AI"): the Ask AI mode is the site's one AI feature, so the panel reads the account's choice.
  useEffect(() => watchAiEnabled(signedIn ? accountApi : null), [signedIn]);
  return (
    <SearchPanel
      {...props}
      entries={entries}
      searchBlog
      useAsk={signedIn ? SIGNED_IN_ASK : SIGNED_OUT_ASK}
    />
  );
}
