// Someone signed out is the same guest in every app (liveworkspace/docs/specs/004-index/one-explorer-contracts.md
// "Guests"). livepeople's own API answers accounts only, so here it does one thing: it lets this browser tell the
// Explorer who is kept in it (docs/specs/007-editor/offline.md).
import { createGuestTokens } from '@liveworkspace/index-client/browser';
import { API_BASE } from '@liveworkspace/workbench/lib/api/base';

export const GUEST_TOKEN_STORAGE_KEY = 'livepeople:v2:guest-token';

export const { readGuestToken, clearGuestToken, completeGuestHandoff, ensureGuestToken } =
  createGuestTokens({
    storageKey: GUEST_TOKEN_STORAGE_KEY,
    sessionPrefix: 'livepeople',
    apiBase: API_BASE,
    fallbackPath: '/explorer',
  });
