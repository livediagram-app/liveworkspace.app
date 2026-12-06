import { afterEach, describe, expect, it, vi } from 'vitest';
import { itemUrl } from '../../shared/apps';
import { BADGE_TAG, createBadges } from './badges';
import { createChip, pastedLink, pasteTarget, rangeOfUrl } from './chip';
import { createHover, OPEN_DELAY_MS, CLOSE_DELAY_MS } from './hover';
import { createLayer } from './layer';
import { LINKS_MAX } from './find';

const diagram = itemUrl('livediagram', 'abc123');
const stops: AbortController[] = [];
const signal = () => {
  const c = new AbortController();
  stops.push(c);
  return c.signal;
};

afterEach(() => {
  for (const c of stops.splice(0)) c.abort();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('badges', () => {
  it('adds one mark per item link, and live dots from one read', async () => {
    document.body.innerHTML = `<p><a id="a" href="${diagram}">Flow</a> and <a href="https://example.com">x</a></p>`;
    const live = vi.fn(async () => ({ abc123: true as const }));
    const badges = createBadges({ scheme: () => 'light', live, idle: (run) => run() });
    badges.scan([document]);
    expect(document.querySelectorAll(BADGE_TAG)).toHaveLength(1);
    expect(document.getElementById('a')?.lastElementChild?.tagName.toLowerCase()).toBe(BADGE_TAG);
    await vi.waitFor(() => expect(badges.isLive('abc123')).toBe(true));
    expect(live).toHaveBeenCalledWith(['abc123']);
    badges.remove();
    expect(document.querySelectorAll(BADGE_TAG)).toHaveLength(0);
  });

  it('finds links added later in one batch, and stops at the page’s cap', async () => {
    vi.useFakeTimers();
    const badges = createBadges({
      scheme: () => 'light',
      live: async () => ({}),
      idle: (run) => run(),
    });
    const a = document.createElement('a');
    a.href = diagram;
    a.textContent = 'later';
    document.body.append(a);
    badges.queue([a]);
    badges.queue([a]);
    await vi.advanceTimersByTimeAsync(500);
    expect(badges.count).toBe(1);
    document.body.innerHTML = Array.from(
      { length: LINKS_MAX + 5 },
      (_, i) => `<a href="${diagram}${i}x">L</a>`,
    ).join('');
    badges.scan([document]);
    expect(badges.count).toBe(LINKS_MAX);
    expect(badges.full()).toBe(true);
  });
});

describe('hover card', () => {
  it('opens after a pause on a link and closes after leaving it', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<a id="a" href="${diagram}">Flow</a><span id="away">x</span>`;
    const layer = createLayer();
    const read = vi.fn(async () => ({
      state: 'denied' as const,
      link: { app: 'livediagram' as const, id: 'abc123', tab: null },
      noun: 'Canvas',
    }));
    const hover = createHover({
      layer,
      scheme: () => 'light',
      read,
      signal: signal(),
      actions: () => ({
        open() {},
        panel() {},
        copy: async () => true,
        signIn() {},
        requestAccess: async () => true,
        preview: async () => null,
      }),
    });
    const a = document.getElementById('a') as HTMLElement;
    a.dispatchEvent(new Event('pointerover', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(OPEN_DELAY_MS - 50);
    expect(hover.isOpen()).toBe(false);
    await vi.advanceTimersByTimeAsync(60);
    expect(hover.isOpen()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(layer.root.textContent).toContain('Request Access');
    expect(read).toHaveBeenCalledWith(a.getAttribute('href'));
    const out = new Event('pointerout', { bubbles: true });
    Object.defineProperty(out, 'relatedTarget', { value: document.getElementById('away') });
    a.dispatchEvent(out);
    await vi.advanceTimersByTimeAsync(CLOSE_DELAY_MS + 10);
    expect(hover.isOpen()).toBe(false);
  });

  it('opens on focus and closes on Escape', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<a id="a" href="${diagram}">Flow</a>`;
    const layer = createLayer();
    const hover = createHover({
      layer,
      scheme: () => 'dark',
      read: async () => null,
      signal: signal(),
      actions: () => ({
        open() {},
        panel() {},
        copy: async () => true,
        signIn() {},
        requestAccess: async () => true,
        preview: async () => null,
      }),
    });
    (document.getElementById('a') as HTMLAnchorElement).focus();
    await vi.advanceTimersByTimeAsync(OPEN_DELAY_MS + 10);
    expect(hover.isOpen()).toBe(true);
    expect(layer.root.textContent).toContain('didn’t load');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(hover.isOpen()).toBe(false);
  });
});

function paste(target: HTMLElement, text: string) {
  const e = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'clipboardData', { value: { getData: () => text } });
  target.dispatchEvent(e);
}

describe('paste as', () => {
  it('reads only one of our item URLs, alone', () => {
    expect(pastedLink(` ${diagram} `)?.link.id).toBe('abc123');
    expect(pastedLink(`see ${diagram}`)).toBeNull();
    expect(pastedLink('https://example.com')).toBeNull();
  });

  it('knows a plain field from a rich editor', () => {
    document.body.innerHTML = `<input id="i"><input id="n" type="number"><textarea id="t"></textarea><div id="r" contenteditable="true"><p id="p">x</p></div>`;
    const el = (id: string) => document.getElementById(id);
    expect(pasteTarget(el('i'))).toEqual({ field: el('i') });
    expect(pasteTarget(el('n'))).toBeNull();
    expect(pasteTarget(el('t'))).toEqual({ field: el('t') });
    // jsdom has no isContentEditable: a rich editor is tested in the browser check.
    expect(pasteTarget(null)).toBeNull();
  });

  it('finds the pasted URL in a rich editor, the whole link when the editor made one', () => {
    document.body.innerHTML = `<div id="r">a <a href="${diagram}">${diagram}</a> b ${diagram} c</div>`;
    const root = document.getElementById('r') as HTMLElement;
    expect(rangeOfUrl(root, diagram)?.toString()).toBe(diagram);
    document.body.innerHTML = `<div id="r"><a href="${diagram}">${diagram}</a></div>`;
    const only = rangeOfUrl(document.getElementById('r') as HTMLElement, diagram);
    expect(only?.startContainer).toBe(document.getElementById('r'));
    expect(rangeOfUrl(document.body, 'https://nothing')).toBeNull();
  });

  it('offers Title Link by the field, and puts the title in place of the URL', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<textarea id="t" class="js-comment-field"></textarea>`;
    const t = document.getElementById('t') as HTMLTextAreaElement;
    const layer = createLayer();
    const chip = createChip({
      layer,
      scheme: () => 'light',
      title: async () => 'Checkout Flow',
      signal: signal(),
    });
    t.value = `See ${diagram}`;
    t.setSelectionRange(t.value.length, t.value.length);
    paste(t, diagram);
    await vi.advanceTimersByTimeAsync(1);
    expect(chip.isShown()).toBe(true);
    const title = [...layer.root.querySelectorAll('button')].find(
      (b) => b.textContent === 'Title Link',
    ) as HTMLButtonElement;
    expect(title.disabled).toBe(false);
    title.click();
    expect(t.value).toBe(`See [Checkout Flow](${diagram})`);
    expect(chip.isShown()).toBe(false);
  });

  it('goes away on typing, and when the item has no title for this person', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<input id="i">`;
    const i = document.getElementById('i') as HTMLInputElement;
    const layer = createLayer();
    let title: string | null = 'Flow';
    const chip = createChip({
      layer,
      scheme: () => 'light',
      title: async () => title,
      signal: signal(),
    });
    paste(i, diagram);
    await vi.advanceTimersByTimeAsync(1);
    expect(chip.isShown()).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
    expect(chip.isShown()).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(chip.isShown()).toBe(false);
    title = null;
    paste(i, diagram);
    await vi.advanceTimersByTimeAsync(1);
    expect(chip.isShown()).toBe(false);
    paste(i, 'plain words');
    await vi.advanceTimersByTimeAsync(1);
    expect(chip.isShown()).toBe(false);
  });
});
