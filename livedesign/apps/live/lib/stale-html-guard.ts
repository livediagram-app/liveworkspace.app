// The pre-boot guard against stale HTML (docs/specs/016-platform/stale-builds.md "The pre-boot guard"), the editors' one
// script (@liveworkspace/workbench/lib/stale-html-guard) with this product's build tag, header and keys. Read by the layout, a server
// component.
import {
  staleHtmlGuardAttributes,
  staleHtmlGuardSource,
} from '@liveworkspace/workbench/lib/stale-html-guard';
import { BUILD_ID_HEADER } from '@livedesign/api-schema';
import { trustedConstant } from '@livedesign/ui/trusted-types';
import { APP_RECOVERY_FLAG, RELOAD_GUARD_KEY } from './workbench-keys';

const GUARD = {
  app: 'livedesign',
  buildHeader: BUILD_ID_HEADER,
  reloadKey: RELOAD_GUARD_KEY,
  appFlag: APP_RECOVERY_FLAG,
};

export const STALE_HTML_GUARD_ATTRIBUTES = staleHtmlGuardAttributes(GUARD);
export const STALE_HTML_GUARD_SCRIPT = trustedConstant(staleHtmlGuardSource(GUARD));
