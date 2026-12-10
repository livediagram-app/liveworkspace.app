// Where Settings › Browser Extension sends people (liveworkspace/docs/specs/010-site/site.md "Settings", Browser
// Extension). The store listing itself is `EXTENSION_STORE_URL` in `@liveworkspace/sites/extension`, the one constant
// the panel, the site's Web Extension page and the help article share.
import { PLATFORM_SITE, workspaceOriginFor } from '@liveworkspace/sites';

/** The help article on installing and using the extension, on liveworkspace.app's help centre. With its trailing
 *  slash, as every help page's address has (liveworkspace/docs/specs/017-help/help-centre.md "The trailing slash"). */
export const EXTENSION_HELP_PATH = '/help/supported-devices/browser-extension/';

const workspaceOrigin = () =>
  typeof window === 'undefined' ? PLATFORM_SITE.url : workspaceOriginFor(window.location.host);

export const extensionHelpUrl = (origin: string = workspaceOrigin()) =>
  `${origin}${EXTENSION_HELP_PATH}`;
