// Where Settings › Browser Extension sends people (liveworkspace/docs/specs/010-site/site.md "Settings", Browser
// Extension). One place for the store listing: null until it is published, and then its Chrome Web Store address.
import { PLATFORM_SITE, workspaceOriginFor } from '@liveworkspace/sites';

/** The extension's Chrome Web Store listing; null until it is published. */
export const EXTENSION_STORE_URL: string | null = null;

/** The help article on installing and using the extension, on liveworkspace.app's help centre. With its trailing
 *  slash, as every help page's address has (liveworkspace/docs/specs/017-help/help-centre.md "The trailing slash"). */
export const EXTENSION_HELP_PATH = '/help/supported-devices/browser-extension/';

const workspaceOrigin = () =>
  typeof window === 'undefined' ? PLATFORM_SITE.url : workspaceOriginFor(window.location.host);

export const extensionHelpUrl = (origin: string = workspaceOrigin()) =>
  `${origin}${EXTENSION_HELP_PATH}`;

/** Where Add to Chrome goes: the store listing, or the help article (which says how to install it) until there is one. */
export const extensionInstallUrl = (
  store: string | null = EXTENSION_STORE_URL,
  origin: string = workspaceOrigin(),
) => store ?? extensionHelpUrl(origin);
