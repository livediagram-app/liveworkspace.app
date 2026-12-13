// Settings › Cloud Sync, for the sync icon and the Sync Enabled pill: the host's way when it has one, else this page's
// address with Cloud Sync named on it. Only their chunks import it, so it stays out of the Explorer's first load.
import { withCloudSyncOpen } from '@liveworkspace/drive/client';

/** How the Explorer's own address names Account › Profile for Cloud Sync, when the host has no way of its own. */
const PROFILE_PARAM = 'profile';

/** Settings › Cloud Sync without the host's way: this page's address with Cloud Sync named on it. */
export function openCloudSyncByAddress(): void {
  window.location.assign(withCloudSyncOpen(window.location.href, PROFILE_PARAM));
}

/** The host's way to Cloud Sync, or the address's. */
export const cloudSyncOpener = (host: (() => void) | undefined): (() => void) =>
  host ?? openCloudSyncByAddress;
