// What a site tells a picker of itself (liveworkspace blueprint cross-app.md "Picking the target"; docs/specs/
// 013-workspace/automations.md "Steps in other apps"): the address it is live at, as people read it, so two sites with
// one name can be told apart. Nothing for a site not live.
import { freeAddressLabel } from '@livesites/api-schema/publish';
import type { Env } from '../types';
import { addressUrlOf, publishingOn } from './publish-env';
import type { RegistryApi } from './publish-service';
import { siteRegistry } from './site-registry';

export async function siteTargetOf(env: Env, siteId: string): Promise<{ address?: string }> {
  if (!publishingOn(env)) return {};
  const reg = await (siteRegistry(env) as unknown as RegistryApi).site(siteId);
  if (reg?.state !== 'live') return {};
  const key = reg.primary ?? '';
  return key ? { address: freeAddressLabel(addressUrlOf(env, key)) } : {};
}
