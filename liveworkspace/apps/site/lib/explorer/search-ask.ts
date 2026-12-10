// Ask from Search in the Explorer (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"; site.md "The Explorer",
// Search): the Search panel's Ask AI mode asks the Ask route of the page's own app, else livedocuments' (as the
// extension does), as the person, with the workspace token every app's api takes. The route's client loads on the
// first question.
import type { AskPost, AskSend } from '@liveworkspace/ask/ask-client';
import type { AppName } from '@liveworkspace/sites';
import { appOrigin, pageApp } from './page-app';
import { workspaceToken } from './token';

/** Whose Ask route answers on liveworkspace.app itself: every app's is the same. */
export const ASK_ROUTE_APP: AppName = 'livedocuments';

/** The POST to the Ask route, with the page's token. */
export const explorerAskPost =
  (doFetch: typeof fetch = fetch): AskPost =>
  async (body, signal) => {
    const token = await workspaceToken();
    return doFetch(`${appOrigin(pageApp() ?? ASK_ROUTE_APP)}/api/ask`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body,
      signal,
      credentials: 'omit',
    });
  };

/** The route's sender, loaded on the first question. */
export const loadExplorerAskSend = (): Promise<AskSend> =>
  import('@liveworkspace/ask/ask-client').then((m) => m.askSenderVia(explorerAskPost()));
