// An app's old Offline page (`/offline`). What it listed is the Explorer's Offline view on liveworkspace.app now
// (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"), and an app shows no Explorer
// pages of its own. A Take Offline, Sync or Delete an older link still asks for (`?convert=…&item=…`) goes straight
// to the item in the app's editor, which runs it (ThisBrowser.tsx). Anything else goes to `/explorer/offline`, its
// query and hash kept, which the app's router sends on to liveworkspace.app. The history entry is replaced either
// way, so Back never lands here again.
//
// The page is static and the app is known as it is built, so its item path is read here, on the server, and handed to
// the redirect: the browser needs that one path, not every app's addresses.

import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import { OfflineRedirectHere } from './offline-redirect-here';

export function OfflineRedirect({ app }: { app: AppName }) {
  return <OfflineRedirectHere itemPath={APP_ITEMS[app].itemPath} />;
}
