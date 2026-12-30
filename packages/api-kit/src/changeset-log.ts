// The changeset log lines (each product's docs/specs/024-agents/blueprints/agent-changesets.md "Observability"):
// one recognisable fingerprint each, with the item, the tab, the changeset id and counts, never
// content.

type LogFields = Readonly<Record<string, string | number | boolean | null>>;

export function changesetLog(level: 'info' | 'warn', fingerprint: string, fields: LogFields): void {
  if (level === 'warn') console.warn(fingerprint, fields);
  else console.info(fingerprint, fields);
}

// The engine's own lines (`[edit-ops] …`), prefixed with where they happened: the item and the tab.
export function engineLog(where: Readonly<Record<string, string>>) {
  return (fingerprint: string, fields: LogFields): void =>
    console.info(fingerprint, { ...where, ...fields });
}
