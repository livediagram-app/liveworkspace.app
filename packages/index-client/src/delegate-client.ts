// The index as an app's own server calls it for an account it has checked itself.
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import { createIndexClient, type IndexClient } from './client';
import {
  DELEGATED_TEAMS_MAX,
  INDEX_API_PATH,
  INDEX_APP_HEADER,
  INDEX_PERSON_HEADER,
  INDEX_TEAMS_HEADER,
  type App,
} from './constants';

export type IndexDelegateOptions = {
  app: App;
  // The app's INDEX_KEY.
  key: string;
  // The account the app acts for, which the app has already checked (an API token's account, say).
  personId: string;
  // The teams that account has joined, as the app knows them (its token's answer).
  teams?: readonly string[];
  // The index API, when not production's.
  baseUrl?: string | null;
  // Sent beside those: the visitor the app is answering (@liveworkspace/api-kit/client-ip `namedVisitorHeaders`).
  headers?: Record<string, string>;
  fetch?: typeof fetch;
};

// The index as an app's server calls it for an account it has checked itself, when the account's own access
// token is not in hand (an API token from the CLI or an AI tool). The index treats the call as that account's,
// but only for this app's items: it lists only them, makes only them, and answers any other as missing
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Reaching the index").
export function createIndexDelegateClient({
  app,
  key,
  personId,
  teams = [],
  baseUrl,
  headers,
  fetch: doFetch,
}: IndexDelegateOptions): IndexClient {
  return createIndexClient({
    baseUrl: withoutTrailingSlashes(baseUrl || `https://www.liveworkspace.app${INDEX_API_PATH}`),
    getToken: () => key,
    headers: {
      ...headers,
      [INDEX_APP_HEADER]: app,
      [INDEX_PERSON_HEADER]: personId,
      [INDEX_TEAMS_HEADER]: teams.slice(0, DELEGATED_TEAMS_MAX).join(','),
    },
    ...(doFetch ? { fetch: doFetch } : {}),
  });
}
