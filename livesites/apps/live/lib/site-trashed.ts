// A site in the Trash (docs/specs/013-workspace/trash.md). The api answers
// 410 `site_trashed` (an ApiError carrying that code); the Offline Mode
// store throws SiteTrashedError for a trashed local record. Callers ask
// isSiteTrashedError and never care which store said it.

import { SITE_TRASHED_ERROR } from '@livesites/api-schema';
import { ApiError } from './api/core';

export class SiteTrashedError extends Error {
  readonly siteId: string;
  constructor(siteId: string) {
    super(`design ${siteId} is in the Trash`);
    this.name = 'SiteTrashedError';
    this.siteId = siteId;
  }
}

export function isSiteTrashedError(err: unknown): boolean {
  return (
    err instanceof SiteTrashedError || (err instanceof ApiError && err.code === SITE_TRASHED_ERROR)
  );
}
