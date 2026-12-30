// The tab as the api now stores it: create_site reads it back for the rev its answer carries.
import type { TabResponse } from '@livesites/api-schema';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { apiJson } from './api';

export async function getTab(
  env: Env,
  token: string,
  siteId: string,
  tabId: string,
): Promise<TabResponse['tab']> {
  const { tab } = await apiJson<TabResponse>(
    env,
    token,
    `/sites/${encodeURIComponent(siteId)}/tabs/${encodeURIComponent(tabId)}`,
  );
  return tab;
}
