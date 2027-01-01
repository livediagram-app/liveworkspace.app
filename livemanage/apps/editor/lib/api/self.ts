// Account self-deletion (@liveworkspace/workbench/lib/api/self), bound to this editor's api core.
import { createSelfApi } from '@liveworkspace/workbench/lib/api/self';
import type { Participant } from '@liveworkspace/workbench/lib/identity';
import { API_BASE, apiFetch, apiHeaders, expectOkOrNull, expectOkVoid } from './core';

export const { apiSendDeletionCode, apiDeleteAccount } = createSelfApi<Participant>({
  get apiBase() {
    return API_BASE;
  },
  apiFetch,
  apiHeaders,
  expectOkOrNull,
  expectOkVoid,
});
