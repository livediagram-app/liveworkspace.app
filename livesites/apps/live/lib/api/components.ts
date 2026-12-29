// The component library's calls (docs/specs/009-elements/components.md "Sharing, collaboration and storage"): read
// the mains a session may see, make one, and patch one element by element. An offline site keeps its library
// in its offline record instead.
import type { ComponentResponse, ComponentsResponse } from '@livesites/api-schema';
import {
  isValidCanvasComponent,
  type ComponentPatch,
  type CanvasComponent,
} from '@livesites/design';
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
export async function apiPutComponent(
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

/** Changes one main by a patch, applied to the stored main element by element; answers it as stored. `local` is
 *  this editor's copy, which an offline site stores as it is. */
export async function apiPatchComponent(
  ownerId: string,
  siteId: string,
  componentId: string,
  patch: ComponentPatch,
  shareCode: string | null,
  local: CanvasComponent,
): Promise<CanvasComponent> {
  if (await isOfflineId(siteId)) {
    await offlineSaveComponent(siteId, local);
    return local;
  }
  const body = JSON.stringify(patch);
  const res = await apiFetch(`${base(siteId)}/${encodeURIComponent(componentId)}`, {
    method: 'PATCH',
    headers: await apiHeaders(ownerId, { share: shareCode, body: true }),
    body,
    ...outliving(body),
  });
  return (await expectOk<ComponentResponse>(res, 'save component')).component;
}
