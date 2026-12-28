// The fields a tab in a pull file holds that `push` leaves behind when it makes the tab (each product's
// docs/specs/015-api/blueprints/cli.md "Pull and push"): a new tab goes up as its name and elements alone, so
// everything else set on it is named rather than dropped without a word.

const SENT = ['id', 'name', 'elements'];

/** The other fields set on the tab, by their names in the file; `said`: those the caller names itself. */
export const unsentFields = (tab: object, said: readonly string[] = []): string[] =>
  Object.entries(tab).flatMap(([key, value]) =>
    value === undefined || value === null || SENT.includes(key) || said.includes(key) ? [] : [key],
  );
