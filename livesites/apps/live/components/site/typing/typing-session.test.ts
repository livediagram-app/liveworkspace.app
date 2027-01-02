// @vitest-environment jsdom
// The cursor put back when the typed words had to move (site-editor.md "Typing goes on while others change the page"),
// in each way a browser tells of a selection inside a shadow root.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startTyping } from './typing-session';
import { editableInJsdom } from './two-people';

beforeEach(() => {
  editableInJsdom();
  if (!globalThis.CSS?.escape) vi.stubGlobal('CSS', { escape: (s: string) => s });
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const section = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = `<section data-section="s">${html}</section>`;
  return d.firstElementChild!;
};
function open() {
  const shadow = document.body
    .appendChild(document.createElement('div'))
    .attachShadow({ mode: 'open' });
  const was = shadow.appendChild(section('<h2 data-node="w">words</h2>'));
  const el = shadow.querySelector<HTMLElement>('h2')!;
  const session = startTyping({
    el,
    shadow,
    section: 's',
    press: null,
    fill: vi.fn(),
    onFinish: vi.fn(),
    onGone: vi.fn(),
    onSettled: vi.fn(),
  });
  const text = el.firstChild as Text;
  const redraw = () => session.redraw(was, section('<p data-node="w">words</p>'));
  return { shadow, el, text, redraw };
}
const put = vi.fn();
const blind = (more: object) =>
  vi.spyOn(window, 'getSelection').mockReturnValue({
    anchorNode: document.body,
    focusNode: document.body,
    setBaseAndExtent: put,
    ...more,
  } as unknown as Selection);

it.each([
  ['forward', [1, 3]],
  ['backward', [3, 1]],
])('puts a %s selection back where only composed ranges tell of it, as in Safari', (dir, at) => {
  const { text, redraw } = open();
  const range = { startContainer: text, startOffset: 1, endContainer: text, endOffset: 3 };
  blind({ direction: dir, getComposedRanges: () => [range] });
  put.mockClear();
  redraw();
  expect(put).toHaveBeenCalledWith(text, at[0], text, at[1]);
});

it('puts a selection of the whole element back on the element the words are in now', () => {
  const { shadow, el, redraw } = open();
  Object.assign(shadow, {
    getSelection: () => ({ anchorNode: el, anchorOffset: 0, focusNode: el, focusOffset: 1 }),
  });
  blind({});
  put.mockClear();
  redraw();
  const now = shadow.querySelector('p');
  expect(put).toHaveBeenCalledWith(now, 0, now, 1);
  expect(shadow.activeElement).toBe(now);
});

it('goes on without a place to put back when the browser tells of none', () => {
  const { shadow, redraw } = open();
  blind({});
  put.mockClear();
  expect(redraw()).not.toBeNull();
  expect(put).not.toHaveBeenCalled();
  expect(shadow.activeElement).toBe(shadow.querySelector('p'));
});
