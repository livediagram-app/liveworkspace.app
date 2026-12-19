// The comparisons' audit trail (README.md "Keep pace with the product"): the README names the date of the last
// full audit, and `pnpm audit:merged` lists the pull requests merged since, so the next audit starts where the
// last one stopped. Pure, so the README line it reads is held by a test.

const AUDIT_LINE = /Last full audit: (\d{4}-\d{2}-\d{2})/;

// The date the README says the comparisons were last audited, or null when its line is gone.
export function lastAuditDate(readme: string): string | null {
  return AUDIT_LINE.exec(readme)?.[1] ?? null;
}

// The `gh pr list` arguments for every pull request merged on or after that date.
export function mergedSinceArgs(date: string): string[] {
  return [
    'pr',
    'list',
    '--state',
    'merged',
    '--search',
    `merged:>=${date}`,
    '--limit',
    '1000',
    '--json',
    'number,title,mergedAt',
  ];
}
