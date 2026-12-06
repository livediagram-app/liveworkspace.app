import { afterEach, describe, expect, it } from 'vitest';
import { PAGE_TEXT_LIMIT, pageContext, trimText } from './page';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('trimText', () => {
  it('folds runs of spaces and blank lines', () => {
    expect(trimText('  Simple   pricing  for teams \n\n\n\n Starter \n £0  ')).toBe(
      'Simple pricing for teams\n\nStarter\n£0',
    );
  });

  it('cuts at the limit with an ellipsis', () => {
    const cut = trimText('word '.repeat(5000));
    expect(cut.length).toBeLessThanOrEqual(PAGE_TEXT_LIMIT);
    expect(cut.endsWith('…')).toBe(true);
    expect(trimText('abcdef', 4)).toBe('abc…');
  });
});

describe('pageContext', () => {
  it('sends the selection when there is one', () => {
    document.title = 'Issue 482';
    expect(pageContext(document, '  When a card needs 3DS  ')).toMatchObject({
      title: 'Issue 482',
      text: 'When a card needs 3DS',
      selection: true,
    });
  });

  it('else the page text, trimmed', () => {
    document.body.innerHTML = '<h1>Payments retry fails</h1><p>The   retry loop gives up.</p>';
    const context = pageContext(document, '');
    expect(context.selection).toBe(false);
    expect(context.text).toContain('Payments retry fails');
    expect(context.text).toContain('The retry loop gives up.');
    expect(context.url).toBe(document.location.href);
  });
});
