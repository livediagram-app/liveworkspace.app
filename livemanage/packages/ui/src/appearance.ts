// Light or dark, one choice for the site and the editor. A plain module: both root layouts are server components that
// inline the script.
import { trustedConstant } from '@liveworkspace/trusted-types';
import { appearanceBootScript } from '@liveworkspace/ui/appearance-storage';

// It says ui-mode because it is stored in people's browsers: never rename it.
export const APPEARANCE_STORAGE_KEY = 'livemanage:v2:ui-mode';

/** Runs before first paint. */
export const APPEARANCE_BOOT_SCRIPT = trustedConstant(appearanceBootScript(APPEARANCE_STORAGE_KEY));
