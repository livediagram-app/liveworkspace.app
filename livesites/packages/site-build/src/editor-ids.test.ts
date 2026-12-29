// The editor's handles left out of a published page (blueprint site-build.md "CSS").
import { describe, expect, it } from 'vitest';
import { withoutEditorIds } from './editor-ids';

describe('withoutEditorIds', () => {
  it('drops every data-node and data-section', () => {
    expect(
      withoutEditorIds(
        '<section class="ls-sec" id="s-a" data-section="a"><p class="n-b" data-node="b">Hi</p></section>',
        '.n-b{color:red}',
      ),
    ).toBe('<section class="ls-sec" id="s-a"><p class="n-b">Hi</p></section>');
  });

  it('keeps the data-node a moved style rule names', () => {
    expect(
      withoutEditorIds(
        '<p data-node="b">One</p><p data-node="c">Two</p>',
        '[data-node="c"]{width:10px!important}',
      ),
    ).toBe('<p>One</p><p data-node="c">Two</p>');
  });

  it('leaves words that only look like the attribute alone', () => {
    const html = '<p>data-node=&quot;x&quot;</p>';
    expect(withoutEditorIds(html, '')).toBe(html);
  });
});
