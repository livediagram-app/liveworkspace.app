// Where a brand kit editor reads and saves its kit (liveworkspace/docs/specs/003-accounts/brand-kit.md "The account
// API"): the person's own at `/brand-kit`, a team's at `/teams/<id>/brand-kit`, over whatever door the host has.
import {
  parseBrandKit,
  type BrandKit,
  type BrandKitAnswer,
} from '@liveworkspace/settings/brand-kit';
import type { SettingsApiResult, SettingsRequest } from '../request';

export type BrandKitSource = {
  read: () => Promise<SettingsApiResult<BrandKitAnswer>>;
  // Null removes the kit.
  save: (kit: BrandKit | null) => Promise<SettingsApiResult<BrandKitAnswer>>;
};

/** The account API path of a kit: the person's own, or a team's. */
export const brandKitPath = (teamId: string | null): string =>
  teamId ? `/teams/${encodeURIComponent(teamId)}/brand-kit` : '/brand-kit';

// An answer read through the parser: whatever came back, the editor holds a valid kit or none.
const shaped = (result: SettingsApiResult<BrandKitAnswer>): SettingsApiResult<BrandKitAnswer> =>
  result.ok
    ? {
        ok: true,
        data: { kit: parseBrandKit(result.data.kit), canEdit: result.data.canEdit === true },
      }
    : result;

/** A kit's source over a host's account request. */
export function requestBrandKitSource(
  request: SettingsRequest,
  teamId: string | null,
): BrandKitSource {
  const path = brandKitPath(teamId);
  return {
    read: async () => shaped(await request<BrandKitAnswer>(path)),
    save: async (kit) =>
      shaped(
        kit ? await request<BrandKitAnswer>(path, 'PUT', { kit }) : await request(path, 'DELETE'),
      ),
  };
}
