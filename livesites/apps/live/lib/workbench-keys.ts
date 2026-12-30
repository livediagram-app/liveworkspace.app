// This editor's own keys for the workbench code it runs (packages/workbench/README.md "Bindings"):
// bound by lib/workbench-bindings.ts, and read as they are by what cannot run the app (the pre-boot
// guard, the e2e fixtures), so this module imports nothing. NEVER change one in place: people's saved
// flags live under them.

/** The browser's debug flag that turns trace lines on in production (docs/specs/003-system-architecture/console-logging.md). */
export const DEBUG_STORAGE_KEY = 'livesites:debug';

/** The sessionStorage map of page to the time of its last guarded reload (docs/specs/016-platform/stale-builds.md "One reload guard"). */
export const RELOAD_GUARD_KEY = 'livesites:stale-chunk-reloads';

/** Set on window once the running app's chunk recovery is installed: the pre-boot guard then stands down. */
export const APP_RECOVERY_FLAG = '__livesitesChunkRecovery';

/** The window event that asks the mounted host to open Settings on a category (`requestOpenSettings`). */
export const OPEN_SETTINGS_EVENT = 'livesites:open-settings';

/** The window event a floating panel sends as it arrives or leaves with no gesture of its own (docs/specs/008-canvas/quick-style-panel.md "Collisions"). */
export const PANEL_PRESENCE_EVENT = 'livesites:panel-presence';

/** The window event a panel layout sends as it is written. */
export const PANEL_LAYOUT_CHANGED_EVENT = 'livesites:panel-layout-changed';

/** The sessionStorage key of the search a `/new?q=` link hands the next start panel. */
export const START_QUERY_KEY = 'livesites:v2:start-query';

/** Test builds only: the localStorage key the e2e specs put a signed-in session under for E2EAuthBridge. */
export const E2E_SESSION_KEY = 'livesites:e2e:session';

/** The localStorage list of the tabs whose empty-tab card this browser has closed. */
export const EMPTY_CARD_DISMISSED_KEY = 'livesites:v2:empty-card-dismissed';

/** The localStorage key of the Format panel's configuration. */
export const FORMAT_CONFIG_KEY = 'livesites:v2:format-config';

/** The localStorage key of the Spotlight panel's configuration, which the shared bindings ask for. */
export const SPOTLIGHT_CONFIG_KEY = 'livesites:v2:spotlight-config';

/** The localStorage key of the page each person was last on, per tab (docs/specs/007-editor/pages-mode.md "Back to the page
 *  you were on"), kept under the mode's old name (Illustrate) so nobody loses the page they were on. */
export const LAST_PAGE_STORAGE_KEY = 'livesites:v2:last-illustrate-page';

/** The localStorage key of the Hide Participant Cursors switch (docs/specs/012-collaboration/collaborator-enhancements.md). */
export const HIDE_CURSORS_KEY = 'livesites:v2:hide-cursors';

/** The localStorage prefix of the tabs a site was split on, one key per site (docs/specs/007-editor/split-view.md). */
export const SPLIT_VIEW_PAIR_PREFIX = 'livesites:v2:split-view-pair:';

/** The localStorage key of the width people chose for the split (docs/specs/007-editor/split-view.md). */
export const SPLIT_VIEW_FRACTION_KEY = 'livesites:v2:split-view-fraction';
