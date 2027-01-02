// The stored preferences' two calls (@liveworkspace/workbench/lib/api/stored-preferences), through this editor's api core.
import { createStoredPreferences } from '@liveworkspace/workbench/lib/api/stored-preferences';
import { apiFetch, apiHeaders } from './core';

export const { apiGetPreferences, apiPutPreferences } = createStoredPreferences({
  apiFetch,
  apiHeaders,
});
