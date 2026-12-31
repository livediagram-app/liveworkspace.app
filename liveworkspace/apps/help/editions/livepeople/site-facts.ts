import { CONTACT_FORM_URL } from '@liveworkspace/sites';
import { PUBLIC_REPO_URL } from '@liveworkspace/sites/security';
import { createPageMetadata } from '@liveworkspace/ui/seo';

// What livepeople's help says of its site. livepeople has no ui package (livepeople/docs/specs/003-system-architecture/
// source-layout.md), so its edition binds the shared chrome itself, here and beside it.
export { CONTACT_FORM_URL };
export const BRAND_APP = 'livepeople' as const;
export const SITE_ID = 'livepeople.app' as const;
export const SITE_NAME = 'livepeople';
export const SITE_URL = 'https://www.livepeople.app';
export const SITE_PITCH = 'A private file for each person you work with';
export const REPO_URL = PUBLIC_REPO_URL;

/** Stored data: never change either in place. The editor reads the same two. */
export const APPEARANCE_STORAGE_KEY = 'livepeople:v2:ui-mode';
export const USER_PREFERENCES_STORAGE_KEY = 'livepeople:user-preferences:v1';

export const { pageMetadata } = /* @__PURE__ */ createPageMetadata({
  url: SITE_URL,
  name: SITE_NAME,
  pitch: SITE_PITCH,
});
