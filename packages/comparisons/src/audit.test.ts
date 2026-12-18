import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { lastAuditDate, mergedSinceArgs } from './audit';

describe('the audit trail', () => {
  it('reads the date of the last full audit from the README', () => {
    const readme = readFileSync(resolve(__dirname, '../README.md'), 'utf8');
    expect(lastAuditDate(readme)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(lastAuditDate('no audit here')).toBeNull();
  });

  it('asks gh for the pull requests merged on or after it', () => {
    const args = mergedSinceArgs('2026-12-18');
    expect(args).toContain('merged:>=2026-12-18');
    expect(args.slice(0, 4)).toEqual(['pr', 'list', '--state', 'merged']);
  });
});
