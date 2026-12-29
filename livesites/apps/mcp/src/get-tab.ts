// The tab as the api now stores it: create_design reads it back for the rev its answer carries.
import type { TabResponse } from '@livesites/api-schema';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { apiJson } from './api';

export async function getTab(
  env: Env,
  token: string,
  designId: string,
  tabId: string,
): Promise<TabResponse['tab']> {
  const { tab } = await apiJson<TabResponse>(
    env,
    token,
    `/designs/${encodeURIComponent(designId)}/tabs/${encodeURIComponent(tabId)}`,
  );
  return tab;
}
