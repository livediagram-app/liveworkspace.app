// The shapes of an editor's Settings catalogue (each product's docs/specs/007-editor/user-preferences.md): its rows, its
// categories and what decides whether a row is offered. An editor's settings-catalogue.ts names them over its own
// preferences, help articles and telemetry (`SettingsSpecs`), and holds the catalogue itself.
//
// The Settings dialog is DATA: the categories, and per category the rows. A row declares how to READ and WRITE itself
// rather than closing over the dialog's state, so the list and the panes stay dumb: they render whatever the catalogue
// says and hand back new preferences. That keeps the preference plumbing in exactly one place per setting.
import type { SettingsIllustrationId } from './settings-illustrations';

// What a row needs to know about the deployment / session to decide whether
// it applies at all. Email rows need BOTH: the EMAIL binding (each product's docs/specs/014-identity/
// transactional-email.md), or nothing can send, AND a signed-in account, or there is no address to send
// to. A guest flipping them would be writing preferences that can never
// apply, so they are absent rather than dead.
// `preferences` (the live values) lets a nested row follow its parent switch
// for the same reason: a setting for a panel that is off has nothing to act on.
export type SettingsRowContextOf<P> = {
  emailEnabled: boolean;
  signedIn: boolean;
  preferences?: P;
  // The tab on screen draws other people's cursors (docs/specs/012-collaboration/collaborator-enhancements.md
  // "Only where cursors are drawn"); absent reads as drawn.
  cursorsDrawn?: boolean;
};

type RowBase<Help extends string, Ctx> = {
  // Stable id. Doubles as the React key and the footnote's element id.
  key: string;
  label: string;
  // The long-form explanation. Rendered as a footnote BELOW the row, iOS
  // style, so the row itself stays one scannable line.
  description: string;
  helpArticle?: Help;
  // Absent = always shown.
  available?: (ctx: Ctx) => boolean;
  // Where this setting's day-to-day control also lives, when it has one.
  // Rendered as a quiet "also in …" note so Settings listing everything
  // doesn't imply the panel gear has gone away.
  alsoIn?: string;
  // A page that says more, under the description, opened in a new tab.
  link?: { href: string; label: string };
  // A small before/after drawing, for a setting whose effect is a LAYOUT
  // rather than a behaviour, see settings-illustrations.tsx.
  illustration?: SettingsIllustrationId;
  // Space-separated, lowercase search synonyms: the words a reader types
  // when they do not know the label ("dark mode" for Theme, "transparency"
  // for opacity, "hotkey" for shortcuts), plus adjacent spellings. Same idea
  // as the help registry's keywords, and searched alongside the label and
  // description: a test fails if a row that needs them has none.
  keywords?: string;
  // Sub-heading this row sits under, within its category. A category holding
  // several unrelated clusters (Editor's Canvas and Mouse rows) reads as one long undifferentiated list without them. Rows
  // sharing a section must be ADJACENT; the pane groups consecutive runs, so
  // a section cannot be split and silently re-headed further down.
  section?: string;
  // The key of a row in the same category this one belongs to: it renders
  // directly beneath that row, indented, in a group named after it
  // (each product's docs/specs/007-editor/user-preferences.md).
  parent?: string;
  // A setting with no effect on a phone-sized viewport, holding the note that
  // says so there. The row stays visible (so Settings reads the same on every
  // device) but greyed and inert on a phone, and the stored value is left
  // alone for the desktop. Without it the control flips freely and appears
  // to do nothing, which reads as a bug.
  desktopOnly?: string;
};

/** Every row kind the editors share, over one editor's preferences (`P`), help articles, telemetry categories and row
 *  context. */
export type SettingsSpecs<P, Help extends string, Category extends string, Ctx> = {
  toggle: RowBase<Help, Ctx> & {
    kind: 'toggle';
    read: (prefs: P) => boolean;
    write: (prefs: P, next: boolean) => P;
    // Telemetry for the flip. The tokens are the EXISTING ones, unchanged and
    // still meaning what they always did, so the dashboard's history stays
    // continuous across this rework.
    event: { category: Category; on: string; off: string };
  };
  // One switch inside a toggle group: its own preference and telemetry, like a toggle row, drawn as a
  // tile in the group's grid under the group's heading and description.
  toggleOption: {
    key: string;
    label: string;
    // Linked from the group's description by this switch's label.
    helpArticle?: Help;
    read: (prefs: P) => boolean;
    write: (prefs: P, next: boolean) => P;
    event: { category: Category; on: string; off: string };
  };
  // Several related switches as one control (the guided tours): one heading and one description over a
  // grid of switch tiles, where separate rows would repeat the same paragraph each time.
  toggleGroup: RowBase<Help, Ctx> & {
    kind: 'toggleGroup';
    toggles: SettingsSpecs<P, Help, Category, Ctx>['toggleOption'][];
  };
  choice: RowBase<Help, Ctx> & {
    kind: 'choice';
    options: readonly { id: string; label: string }[];
    read: (prefs: P) => string;
    write: (prefs: P, next: string) => P;
    // Choices fire one 'Changed' event naming the setting, not the value,
    // matching what the Map popover already emits.
    event: { category: Category; changed: string };
  };
  slider: RowBase<Help, Ctx> & {
    kind: 'slider';
    min: number;
    max: number;
    step: number;
    format: (value: number) => string;
    read: (prefs: P) => number;
    write: (prefs: P, next: number) => P;
    // Shows the value live while the thumb is dragged, before the release
    // commits it; called with null once the drag ends. Absent = no live effect.
    preview?: (value: number | null) => void;
    event: { category: Category; changed: string };
  };
  // Appearance is the one row that is NOT a stored preference: it is device-local
  // (the product's `ui-mode` key), because a pre-hydration script has to apply it
  // before first paint to avoid a theme flash (each product's docs/specs/007-editor). It therefore carries
  // no read/write here and is rendered against its own store.
  appearance: RowBase<Help, Ctx> & { kind: 'appearance' };
  // API tokens (each product's docs/specs/015-api/public-api-and-tokens.md): the whole manager, create, one-time reveal,
  // list and revoke. Not a preference at all: it reads account state from the api, so like the
  // appearance row it carries no read/write pair.
  tokens: RowBase<Help, Ctx> & { kind: 'tokens' };
  // A card with no control: it stands in for settings the reader cannot use
  // yet and says why. A section whose rows all vanish would otherwise take the
  // section heading with it, so the reader never learns the settings exist,
  // which is the opposite of what a "find everything here" panel is for.
  // `signIn` marks a note whose reason is "you need an account", which then
  // ends with the Sign In link (each product's docs/specs/007-editor/user-preferences.md).
  note: RowBase<Help, Ctx> & { kind: 'note'; note: string; signIn?: boolean };
  // Keyboard shortcuts, like appearance, are a PER-DEVICE localStorage toggle
  // rather than a synced preference: whether you want Cmd-Z bound
  // depends on the keyboard in front of you, not on the account. So it too
  // carries no read/write pair and is rendered against its own store.
  shortcuts: RowBase<Help, Ctx> & { kind: 'shortcuts' };
  // Hide Participant Cursors (each product's docs/specs/012-collaboration/collaborator-enhancements.md): per-device like
  // the shortcuts switch, so it too carries no read/write pair and is rendered against its own store
  // (hooks/collab/useHideCursors), the one the Collaborators modal's switch reads.
  hideCursors: RowBase<Help, Ctx> & { kind: 'hideCursors' };
  // The shortcut catalogue itself (shortcut-sections.ts), rendered as the
  // collapsible reference list that used to be its own Keyboard Shortcuts
  // window. Read-only, so no read/write pair either.
  shortcutList: RowBase<Help, Ctx> & { kind: 'shortcutList' };
  // Account identity, read from the account, and account deletion. Neither is a
  // preference: they moved here from /explorer/profile (each product's docs/specs/014-identity/
  // profile-and-email-notifications.md) when that page was retired, because everything else it held was already in this
  // dialog.
  identity: RowBase<Help, Ctx> & { kind: 'identity' };
  deleteAccount: RowBase<Help, Ctx> & { kind: 'deleteAccount' };
  // Reset All Settings: every preference back to its default, above Delete
  // Account in the Danger Zone. Not a preference itself: it clears them.
  resetSettings: RowBase<Help, Ctx> & { kind: 'resetSettings' };
  // Default Folders (each product's docs/specs/013-workspace/default-folders.md "Settings"): where new items go when made
  // without a place. Not a preference: the shared Explorer reads and writes them on the index.
  defaultFolders: RowBase<Help, Ctx> & { kind: 'defaultFolders' };
  // Cookie Choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Changing it"): this address's cookie choice,
  // drawn by @liveworkspace/settings-ui's CookieChoiceRow. Not a preference: the choice is the `lw_consent` cookie.
  cookieChoice: RowBase<Help, Ctx> & { kind: 'cookieChoice' };
};

/** One more row kind, an editor's own (livediagram's `retiredParts`, livehuddle's `desktopNotifications`). */
export type OwnSettingsRow<Kind extends string, Help extends string, Ctx> = RowBase<Help, Ctx> & {
  kind: Kind;
};

/** A category: `Id` the editor's categories, `ParentId` its top-level ones, `Row` its row kinds. */
export type SettingsCategoryOf<
  Id extends string,
  ParentId extends string,
  Row,
  Help extends string,
> = {
  id: Id;
  label: string;
  // The top-level category this is a sub-category of (Panels holds one per
  // panel, Account its Notifications and API Tokens). The list nests it, untiled and indented, beneath its
  // parent; it is still its own pane. A parent's sub-categories follow it
  // directly, like a section's rows.
  parent?: ParentId;
  // Old ids of categories folded into this one (Editor's `draw`, `pages`), so a remembered category or a
  // `?settings=` deep link to one still lands here.
  aliases?: readonly string[];
  // A line under a section's heading, for what every row in it shares (Documents' Default Folders,
  // the Tours' "offer again"), said once rather than under each row.
  sectionNotes?: Record<string, { note: string; helpArticle?: Help }>;
  // Sections drawn as a closed accordion, for rows people rarely look for (the Tours' Element Tours): the heading
  // opens them, and Settings opened on one of their rows opens them itself.
  collapsedSections?: readonly string[];
  rows: Row[];
};
