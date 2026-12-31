'use client';

// The glyphs the badge and the panel share.
import {
  lucideCircleAlert,
  lucideGitPullRequest,
  lucideLock,
  lucideLockOpen,
  lucidePencil,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import type { GithubMark } from './github-words';

export const LockIcon = /* @__PURE__ */ lucideGlyph(lucideLock, 16);
export const UnlockIcon = /* @__PURE__ */ lucideGlyph(lucideLockOpen, 16);
export const PullIcon = /* @__PURE__ */ lucideGlyph(lucideGitPullRequest, 16);
export const PencilIcon = /* @__PURE__ */ lucideGlyph(lucidePencil, 16);

export const MARK_ICON: Record<GithubMark, ReturnType<typeof lucideGlyph>> = {
  lock: LockIcon,
  unlock: UnlockIcon,
  person: PencilIcon,
  pull: PullIcon,
  warning: /* @__PURE__ */ lucideGlyph(lucideTriangleAlert, 16),
  problem: /* @__PURE__ */ lucideGlyph(lucideCircleAlert, 16),
};
