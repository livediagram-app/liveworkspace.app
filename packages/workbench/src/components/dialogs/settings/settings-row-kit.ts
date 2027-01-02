// What the editors' Settings rows are made with: how a switch's preference is read and written, the builders each
// catalogue calls for its own rows, and which of a catalogue's rows are offered now (each product's
// docs/specs/007-editor/user-preferences.md). Pure data and functions, as the catalogues are.
import { UI_SCALE_MAX, UI_SCALE_MIN, UI_SCALE_STEP } from '../../../lib/ui-scale';

type Switched<Key extends string> = { [K in Key]?: boolean };

const writeSwitch =
  <Key extends string>(key: Key) =>
  <P extends Switched<Key>>(prefs: P, next: boolean): P => ({ ...prefs, [key]: next });

/** A switch that is on unless stored `false`. */
export const onByDefault = <Key extends string>(key: Key) => ({
  read: (prefs: Switched<Key>): boolean => prefs[key] !== false,
  write: writeSwitch(key),
});

/** A switch that is off unless stored `true`. */
export const offByDefault = <Key extends string>(key: Key) => ({
  read: (prefs: Switched<Key>): boolean => prefs[key] === true,
  write: writeSwitch(key),
});

// One email notification switch (each product's docs/specs/014-identity/profile-and-email-notifications.md): only
// where the deployment sends email AND the reader is signed in, since a guest has no address.
export const emailSwitch = <const Key extends string, const Copy extends object>(
  key: Key,
  copy: Copy,
) => ({
  kind: 'toggle' as const,
  key,
  section: 'Email',
  ...copy,
  available: (ctx: { emailEnabled: boolean; signedIn: boolean }) =>
    ctx.emailEnabled && ctx.signedIn,
  ...onByDefault(key),
});

// A panel's switch, on unless stored `false`. First of its section in Panels, with that panel's other rows nested
// beneath it (`parent`), so they are offered only while it is on (`visibleSettings`).
export const panelSwitch = <const Key extends string, const Copy extends object>(
  key: Key,
  copy: Copy,
) => ({ kind: 'toggle' as const, key, ...copy, ...onByDefault(key) });

// A tour's switch (user-preferences.md "Getting Started"). INVERTED against its stored
// preference: the switch asks "offer me this tour?", the preference records "already seen". The
// telemetry tokens still track the PREFERENCE, not the switch, so each dashboard series keeps
// meaning what it always has: switching ON sets `<tour>Seen` false, which is '<Tour>SeenOff'.
export const tourSwitch = <const Key extends string, const Copy extends object>(
  key: Key,
  copy: Copy,
  section: string | undefined,
) => ({
  kind: 'toggle' as const,
  key,
  section,
  ...copy,
  read: (prefs: Switched<Key>): boolean => prefs[key] !== true,
  write: <P extends Switched<Key>>(prefs: P, next: boolean): P => ({ ...prefs, [key]: !next }),
});

// What every UI scale slider shares (each product's docs/specs/007-editor/ui-scale.md).
export const UI_SCALE_SLIDER = {
  kind: 'slider',
  desktopOnly:
    'UI Scale is desktop only, so a phone always uses 100%. Your choice still applies on a larger screen.',
  min: UI_SCALE_MIN,
  max: UI_SCALE_MAX,
  step: UI_SCALE_STEP,
  format: (v: number) => `${Math.round(v * 100)}%`,
} as const;

// The Mouse section's rows answer a hover and a middle button, which a phone has neither of, so they are inert there
// and share this note.
export const MOUSE_DESKTOP_ONLY =
  'A mouse setting, so it has no effect on a phone. Your choice still applies on a larger screen.';

type OfferedRow = {
  kind: string;
  key: string;
  parent?: string;
  available?: (ctx: never) => boolean;
  // A switch whose nested rows stay offered while it is off (livediagram's Watch It Built and Show Me).
  nestedWhileOff?: boolean;
  read?: (prefs: never) => unknown;
};
type OfferedCategory<Row> = { id: string; label: string; parent?: string; rows: Row[] };
/** What an editor's own rows are asked `available` with. */
type ContextOf<C extends OfferedCategory<OfferedRow>> = Parameters<
  NonNullable<C['rows'][number]['available']>
>[0];

// A row nested under a switch (`parent`) is offered only while that switch is
// on, when the live preferences are known. One rule for every nested row, so
// a new panel's rows follow its Enable switch with no extra wiring.
function parentSwitchOn(
  rows: readonly OfferedRow[],
  row: OfferedRow,
  preferences: unknown,
): boolean {
  if (!row.parent || !preferences) return true;
  const parent = rows.find((r) => r.key === row.parent);
  return (
    parent?.kind !== 'toggle' ||
    !!parent.nestedWhileOff ||
    parent.read?.(preferences as never) === true
  );
}

/** The categories actually offered right now, with each one's rows filtered to those that apply. A category left with no
 *  applicable rows drops out entirely rather than becoming a row that pushes a blank pane. */
export function offeredSettings<C extends OfferedCategory<OfferedRow>>(
  categories: readonly C[],
  ctx: ContextOf<C>,
): C[] {
  const { preferences } = ctx as { preferences?: unknown };
  return categories
    .map((c) => ({
      ...c,
      rows: c.rows.filter(
        (r) =>
          (!r.available || r.available(ctx as never)) && parentSwitchOn(c.rows, r, preferences),
      ),
    }))
    .filter((c) => c.rows.length > 0);
}

/** The same inside a workbench (each product's docs/specs/013-workspace/blueprints/workbench-embeds.md, Surface table):
 *  without the `hidden` categories, the account and everything beyond the one item. A category nested under one goes
 *  with it, so nothing is left without its parent. The workbench sets the frame's scheme (WB15), so the frame offers no
 *  choice of its own. */
export function workbenchSettings<C extends OfferedCategory<{ kind: string }>>(
  offered: readonly C[],
  hidden: ReadonlySet<string>,
): C[] {
  return offered
    .filter((c) => !hidden.has(c.id) && (c.parent === undefined || !hidden.has(c.parent)))
    .map((c) => ({ ...c, rows: c.rows.filter((r) => r.kind !== 'appearance') }))
    .filter((c) => c.rows.length > 0);
}

/** A category's name as a path from the top level: "Account › Notifications" for a sub-category, just the label
 *  otherwise. Where the name is shown away from the list that nests it (the canvas search's "in …"). */
export function settingsPath<C extends { id: string; label: string; parent?: string }>(
  categories: readonly C[],
  category: C,
): string {
  const parent = category.parent && categories.find((c) => c.id === category.parent);
  return parent ? `${parent.label} › ${category.label}` : category.label;
}
