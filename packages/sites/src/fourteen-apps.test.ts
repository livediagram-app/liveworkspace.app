import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FOURTEEN_APPS } from './fourteen-apps-testing';
import { appsByCategory } from './index';

describe('the fourteen made-up apps', () => {
  it('are five, five and four', () => {
    expect(FOURTEEN_APPS).toHaveLength(14);
    expect(new Set(FOURTEEN_APPS.map((app) => app.id)).size).toBe(14);
    expect(appsByCategory(FOURTEEN_APPS).map(({ apps }) => apps.length)).toEqual([5, 5, 4]);
  });

  it('are imported by tests alone, so they never ship', () => {
    const files = execFileSync(
      'git',
      ['grep', '-l', 'fourteen-apps-testing', '--', '*.ts', '*.tsx'],
      {
        cwd: resolve(__dirname, '../../..'),
        encoding: 'utf8',
      },
    )
      .split('\n')
      .filter((file) => file && !file.startsWith('packages/sites/src/fourteen-apps'));
    expect(files.filter((file) => !/\.test\.tsx?$/.test(file))).toEqual([]);
  });
});
