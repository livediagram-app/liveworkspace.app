// Shared styling for the bottom-bar control cluster (ChromeControls +
// AppearanceToggle).
//
// `labelled` (the editor's tab bar) adds a text label beside each icon
// from `sm` up; below it the buttons stay square icon targets, since a
// phone's bar has no room for words (docs/specs/007-editor/editor-app.md).
//
// On a touch screen each control's pad reaches past its 28px box (liveworkspace/docs/specs/022-interface-design/
// tab-bar-touch-targets.md). From `sm` up the pad is 44px and the cluster's margin stands neighbours 16px apart, so
// pads meet edge to edge. A phone's bar is tighter, for its tabs' sake: neighbours stand 8px apart (the bar's gap) and
// each pad is 36px wide (44px tall), still meeting edge to edge, never overlapping. Under a mouse nothing moves.
export const CHROME_TOUCH_GAP = 'sm:pointer-coarse:ml-4 max-sm:pointer-coarse:before:-inset-x-1';
// Below `sm` the controls also sit 4px lower (`max-sm:mt-2` in a centred row), level with the tabs' names, Add tab
// and Connect a File, which all stand on the bar's foot.
export const CHROME_BTN = `relative touch-target flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 max-sm:mt-2 sm:ml-1 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white ${CHROME_TOUCH_GAP}`;
export const CHROME_BTN_LABELLED = 'sm:gap-1.5 sm:px-2';

// The cluster itself (ChromeControls): from `sm` up its controls stand 4px apart (each button's own `sm:ml-1`), out of
// the bar's 8px gap, so Learn, Tools, Settings, the bell and the light / dark switch read evenly spaced (Work
// Tracker 1557: the bar's gap plus a button's margin left 12px after Settings but 4px inside the bell's pair). With
// labels on, the bell and the switch take the labelled buttons' padding too, so the space between one control's ink
// and the next is the same all along. A phone's bar lays the controls straight into its own row (`contents`), at the
// bar's gap, as before.
export const CHROME_CLUSTER = 'contents sm:flex sm:shrink-0 sm:items-center';

// The notification list and the light / dark switch, a pair kept together (the owner, 2026-11-20). A phone's tab bar leaves both out, so its tabs have that room (Work Tracker 1508; editor-app.md "Tab
// bar"): the theme is in Settings › Appearance, and a leaving toast, with no bell on screen to go to, fades where it
// is (toast-collapse.ts). `phone:` is each app's own variant (app/globals.css), which Tailwind finds here.
export const CHROME_PHONE_HIDDEN_PAIR = 'inline-flex shrink-0 items-center phone:hidden';

// Send Feedback's smiley: a phone's tab bar leaves it out too, for its tabs' sake; it is the Apps drawer's Feedback tile
// there (phone-apps/phone-feedback.ts).
export const CHROME_PHONE_HIDDEN = 'phone:hidden';

export function ChromeLabel({ show, children }: { show: boolean; children: string }) {
  return show ? <span className="hidden text-xs font-medium sm:inline">{children}</span> : null;
}
