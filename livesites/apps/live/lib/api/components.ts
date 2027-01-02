// The component library's calls (docs/specs/009-elements/components.md "Sharing, collaboration and storage"): read
// the mains a session may see, and make one. An offline site keeps its library
// in its offline record instead.
import { whileItStays } from '@liveworkspace/workbench/lib/offline/item-moves';
import type { ComponentResponse, ComponentsResponse } from '@livesites/api-schema';
import { isValidCanvasComponent, type CanvasComponent } from '@livesites/design';
import { isOfflineId, offlineLoadComponents, offlineSaveComponent } from '../offline/offline-store';
import { outliving } from '@liveworkspace/workbench/lib/page-leave';
import { API_BASE, apiFetch, apiHeaders, expectOk, expectOkOrNull } from './core';

const base = (siteId: string) => `${API_BASE}/sites/${siteId}/components`;

/** The mains this session may see (a tab-scoped link: only those its tab uses). Archived ones included. */
export async function apiLoadComponents(
  ownerId: string,
  siteId: string,
  shareCode: string | null,
): Promise<CanvasComponent[]> {
  if (await isOfflineId(siteId)) return offlineLoadComponents(siteId);
  const res = await apiFetch(base(siteId), {
    headers: await apiHeaders(ownerId, { share: shareCode }),
  });
  const body = await expectOkOrNull<ComponentsResponse>(res, 'load components');
  // A main that does not validate is skipped rather than drawn: its instances show as missing.
  return (body?.components ?? []).filter(isValidCanvasComponent);
}

/** Makes (or replaces) one main; answers it as stored. */
export const apiPutComponent = (
  ...args: Parameters<typeof apiPutComponentWhereItIs>
): ReturnType<typeof apiPutComponentWhereItIs> =>
  whileItStays(args[1], () => apiPutComponentWhereItIs(...args));

async function apiPutComponentWhereItIs(
  ownerId: string,
  siteId: string,
  component: CanvasComponent,
  shareCode: string | null,
): Promise<CanvasComponent> {
  if (await isOfflineId(siteId)) {
    await offlineSaveComponent(siteId, component);
    return component;
  }
  return cloudPutComponent(ownerId, siteId, component, shareCode);
}

/** The server half of apiPutComponent, whatever the offline index says: an Offline Mode sync writes the cloud copy's
 *  library while the id is still registered offline. */
export async function cloudPutComponent(
  ownerId: string,
  siteId: string,
  component: CanvasComponent,
  shareCode: string | null,
): Promise<CanvasComponent> {
  const body = JSON.stringify(component);
  const res = await apiFetch(`${base(siteId)}/${encodeURIComponent(component.id)}`, {
    method: 'PUT',
    headers: await apiHeaders(ownerId, { share: shareCode, body: true }),
    body,
    ...outliving(body),
  });
  return (await expectOk<ComponentResponse>(res, 'save component')).component;
}
