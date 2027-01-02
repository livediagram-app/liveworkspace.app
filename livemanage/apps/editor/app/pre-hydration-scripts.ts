// What runs before the page hydrates. Each is a constant: nothing a person typed is ever in one.
import { SIGNED_IN_HINT_COOKIE } from '@livemanage/api-schema';
import { USER_PREFERENCES_STORAGE_KEY } from '@livemanage/ui/telemetry';
import { firstTouchBootScript } from '@liveworkspace/attribution';
import { silentCookiesForHint, silentSignInBootScript } from '@liveworkspace/auth-client/silent';
import { trustedConstant } from '@liveworkspace/trusted-types';
import { API_BASE } from '@liveworkspace/workbench/lib/api/base';

export const REDUCE_MOTION_BOOT_SCRIPT = trustedConstant(
  `try{var p=JSON.parse(localStorage.getItem('${USER_PREFERENCES_STORAGE_KEY}')||'{}');if(p&&p.reduceMotion===true)document.documentElement.classList.add('reduce-motion')}catch(e){}`,
);

export const SILENT_SIGN_IN_BOOT_SCRIPT = trustedConstant(
  silentSignInBootScript({
    apiBase: API_BASE,
    cookies: silentCookiesForHint(SIGNED_IN_HINT_COOKIE),
    skipPaths: ['/sign-in', '/get-started', '/auth'],
  }),
);

const FIRST_TOUCH = firstTouchBootScript({
  enabled: process.env.NEXT_PUBLIC_TELEMETRY_ENABLED === 'true',
  preferencesKey: USER_PREFERENCES_STORAGE_KEY,
});
export const FIRST_TOUCH_BOOT_SCRIPT = FIRST_TOUCH ? trustedConstant(FIRST_TOUCH) : null;
