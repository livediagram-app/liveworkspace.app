// Where a brand kit editor reads and saves its kit (liveworkspace/docs/specs/003-accounts/brand-kit.md "The account
// API"): the person's own at `/brand-kit`, a team's at `/teams/<id>/brand-kit`, over whatever door the host has.
import type { BrandKit, BrandKitAnswer } from '@liveworkspace/settings/brand-kit';
import type { SettingsApiResult } from '../request';

export type BrandKitSource = {
  read: () => Promise<SettingsApiResult<BrandKitAnswer>>;
  // Null removes the kit.
  save: (kit: BrandKit | null) => Promise<SettingsApiResult<BrandKitAnswer>>;
};
