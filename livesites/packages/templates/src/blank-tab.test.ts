import { describe, expect, it } from 'vitest';
import { isValidTab } from '@livesites/design';
import { buildBlankTab } from './blank-tab';

describe('buildBlankTab', () => {
  it('makes a valid tab with nothing drawn on it', () => {
    const tab = buildBlankTab('t1', 'Harbour');
    expect(tab).toMatchObject({ id: 't1', name: 'Harbour', elements: [], opensIn: 'pages' });
    expect(tab.templateChosen).toBe(true);
    expect(tab.site).toBeUndefined();
    expect(isValidTab(tab)).toBe(true);
  });

  it('takes the theme asked for', () => {
    expect(buildBlankTab('t1', 'Harbour', 'ocean').theme).toBe('ocean');
  });
});
