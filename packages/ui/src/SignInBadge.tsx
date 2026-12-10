// The Sign In badge: what a guest sees on an AI control they need an account for, rather than nothing (livedocuments'
// docs/specs/007-editor/describe-a-page.md "A guest"; Work Tracker 1652). A small door glyph in a white-ringed disc,
// set on the control's bottom right corner, as the Tools menu's rows once wore it (the same disc, glyph and ring),
// one component for every app that badges an AI button for a guest. Decoration only: the control's own name says
// "Sign In" (its aria-label and tooltip), so the badge is hidden from a screen reader. A `relative` wrapper round
// the control holds it, beside the control rather than in it, so the control's own glyph stays its one centred glyph
// (optical-alignment.md).
import { lucideLogIn } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from './icons/lucide-glyph';

const DoorIcon = /* @__PURE__ */ lucideGlyph(lucideLogIn, 10);

/** The words a badged control's name ends with: "Describe a Slide with AI: Sign In". */
export const SIGN_IN_BADGE_WORDS = 'Sign In';

export function SignInBadge({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      data-sign-in-badge=""
      className={`pointer-events-none absolute -bottom-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-slate-100 text-slate-600 ring-2 ring-white dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-900${
        className ? ` ${className}` : ''
      }`}
    >
      <DoorIcon />
    </span>
  );
}
