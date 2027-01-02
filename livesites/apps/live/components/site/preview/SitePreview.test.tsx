// @vitest-environment jsdom
// The Preview (docs/specs/004-interface-design/site-editor.md "Preview"): the Publish panel foot's button, the view drawn at
// /site/<id>/preview, and the presses its page answers (page links inside the preview, sections, forms off).
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@livesites/design/site';
import { bakerySite } from '@livesites/site-build/testing';
import { DEFAULT_FRAME } from '../devices';
import { resetSiteEditorForTests, setSiteEditor } from '../site-editor-store';
import {
  PREVIEW_DESCRIPTION,
  PREVIEW_NO_PAGES,
  PreviewButton,
  previewStartRoute,
} from './PreviewButton';
import { PREVIEW_SANDBOX, wirePreviewPage } from './PreviewFrame';
import { backToEditor, FORMS_NOTICE, SitePreview } from './SitePreview';

const ctx: {
  siteId: string | null;
  tabs: { site?: Site | null }[];
  selfParticipant: { id: string };
} = {
  siteId: 'abc',
  tabs: [],
  selfParticipant: { id: 'u1' },
};
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useEditorContext: () => ctx,
  useOptionalEditorContext: () => ctx,
}));
vi.mock('../connected/useConnectedReads', () => ({ useConnectedReads: () => ({}) }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

beforeEach(() => {
  resetSiteEditorForTests();
  ctx.siteId = 'abc';
  ctx.tabs = [{ site: bakerySite() }];
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('the Preview button', () => {
  it('opens the draft in the site’s one Preview tab, on the page the editor shows', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    setSiteEditor({ pageId: 'menu' });
    render(<PreviewButton />);
    const button = screen.getByRole('button', { name: 'Preview' });
    expect(button.textContent).toBe('Preview');
    expect(button.getAttribute('aria-disabled')).toBeNull();
    expect(document.body.textContent).toContain(PREVIEW_DESCRIPTION);
    fireEvent.click(button);
    expect(open).toHaveBeenCalledWith('/site/abc/preview/menu', 'livesites-preview-abc');
  });

  it('is off, saying why, while the site has no page', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    ctx.tabs = [{ site: { ...bakerySite(), pages: [] } }];
    render(<PreviewButton />);
    const button = screen.getByRole('button', { name: 'Preview' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(document.body.textContent).toContain(PREVIEW_NO_PAGES);
    fireEvent.click(button);
    expect(open).not.toHaveBeenCalled();
  });

  it('is the glyph alone, named Preview, as a square among the Pages foot’s controls', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<PreviewButton square="size-8" />);
    const button = screen.getByRole('button', { name: 'Preview' });
    expect(button.textContent).toBe('');
    expect(button.className).toContain('size-8');
    expect(document.body.textContent).toContain(PREVIEW_DESCRIPTION);
    fireEvent.click(button);
    expect(open).toHaveBeenCalledWith('/site/abc/preview', 'livesites-preview-abc');
  });

  it('opens on the home page for a page the preview does not draw', () => {
    expect(previewStartRoute(bakerySite(), 'journal')).toBe('/');
    expect(previewStartRoute(bakerySite(), null)).toBe('/');
    expect(previewStartRoute(null, 'menu')).toBe('/');
  });
});

describe('the Preview view', () => {
  const frame = () => document.querySelector<HTMLIFrameElement>('iframe[data-site-preview]')!;

  it('draws the page the address names in a sandboxed frame, its links inside the preview', () => {
    window.history.replaceState(null, '', '/site/abc/preview/menu');
    render(<SitePreview />);
    const f = frame();
    expect(f.getAttribute('sandbox')).toBe(PREVIEW_SANDBOX);
    expect(f.getAttribute('sandbox')).not.toContain('allow-scripts');
    expect(f.getAttribute('sandbox')).not.toContain('allow-forms');
    const html = f.srcdoc;
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/site/abc/preview/menu"');
    expect(html).not.toContain('action="/_contact/');
    expect(screen.getByRole('button', { name: /Back to Editor/ })).toBeTruthy();
  });

  it('says forms are off on a page with a form', () => {
    window.history.replaceState(null, '', '/site/abc/preview');
    render(<SitePreview />);
    expect(screen.queryByText('Forms are off')).toBeNull();
    cleanup();
    window.history.replaceState(null, '', '/site/abc/preview/visit');
    render(<SitePreview />);
    expect(frame().srcdoc).toContain('data-ls-preview-off');
    expect(screen.getByText('Forms are off')).toBeTruthy();
  });

  it('switches the frame to a tablet’s and a phone’s width', () => {
    window.history.replaceState(null, '', '/site/abc/preview');
    render(<SitePreview />);
    const page = frame();
    expect(page.style.width).toBe('1440px');
    fireEvent.click(screen.getByRole('button', { name: 'Phone' }));
    expect(page.style.width).toBe('402px');
    // The screen less the strip under its camera.
    expect(page.style.height).toBe('812px');
    expect(document.querySelector('[data-device-strip]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tablet' }));
    expect([frame().style.width, frame().style.height]).toEqual(['834px', '1210px']);
    expect(document.querySelector('[data-device-strip]')).toBeNull();
    // Sizes alone change: the same frame, never loaded again, keeps its scroll.
    expect(frame()).toBe(page);
  });

  const body = () => document.querySelector('[data-device-body]');
  const keep = (frame: object) =>
    localStorage.setItem('livesites:frame:abc', JSON.stringify({ ...DEFAULT_FRAME, ...frame }));

  it('shows the device the editor remembers, in its body, and follows it there', async () => {
    keep({ device: 'iphone-se', landscape: true });
    window.history.replaceState(null, '', '/site/abc/preview');
    render(<SitePreview />);
    expect([frame().style.width, frame().style.height]).toEqual(['667px', '375px']);
    await waitFor(() => expect(body()).not.toBeNull());
    keep({ device: 'pixel-10' });
    act(() => void window.dispatchEvent(new StorageEvent('storage')));
    expect([frame().style.width, frame().style.height]).toEqual(['412px', '872px']);
    expect(frame().getAttribute('sandbox')).toBe(PREVIEW_SANDBOX);
  });

  it('has no body at Custom or across the full window', async () => {
    keep({ device: 'iphone-17' });
    window.history.replaceState(null, '', '/site/abc/preview');
    render(<SitePreview />);
    await waitFor(() => expect(body()).not.toBeNull());
    const page = frame();
    fireEvent.click(screen.getByRole('button', { name: 'Full Window' }));
    expect(body()).toBeNull();
    expect(page.style.width).toBe('');
    expect(frame()).toBe(page);
    expect(screen.getByRole('button', { name: 'Phone' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    cleanup();
    keep({ device: 'custom', custom: { width: 700, height: 500 } });
    render(<SitePreview />);
    expect(frame().style.width).toBe('700px');
    expect(frame().style.height).toBe('');
    expect(body()).toBeNull();
  });

  it('says so for a route the site has no page at, with a way home', () => {
    window.history.replaceState(null, '', '/site/abc/preview/nowhere');
    render(<SitePreview />);
    expect(screen.getByText('No page at this address.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Go to the Home Page' }));
    expect(window.location.pathname).toBe('/site/abc/preview');
    expect(frame()).toBeTruthy();
  });

  it('tucks its bar to a chip and back', () => {
    window.history.replaceState(null, '', '/site/abc/preview');
    render(<SitePreview />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide the Preview Bar' }));
    expect(screen.queryByRole('button', { name: /Back to Editor/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show the Preview Bar' }));
    expect(screen.getByRole('button', { name: /Back to Editor/ })).toBeTruthy();
  });
});

// A blank page of its own, as the preview's frame holds: a detached frame's document.
function blankPage(): Document {
  const holder = document.createElement('iframe');
  document.body.appendChild(holder);
  return holder.contentDocument!;
}

describe('the preview page’s presses', () => {
  function page(body: string) {
    const doc = blankPage();
    doc.body.innerHTML = body;
    const handlers = { current: { onPage: vi.fn(), onFormTried: vi.fn() } };
    wirePreviewPage(doc, handlers);
    const press = (el: Element, init: MouseEventInit = {}) => {
      const e = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
      el.dispatchEvent(e);
      return e;
    };
    return { doc, handlers: handlers.current, press };
  }

  it('opens a page of the site inside the preview', () => {
    const { doc, handlers, press } = page('<a href="/site/abc/preview/menu"><span>Menu</span></a>');
    const e = press(doc.querySelector('span')!);
    expect(e.defaultPrevented).toBe(true);
    expect(handlers.onPage).toHaveBeenCalledWith('/menu');
  });

  it('leaves a modified press to the browser', () => {
    const { doc, handlers, press } = page('<a href="/site/abc/preview/menu">Menu</a>');
    const e = press(doc.querySelector('a')!, { metaKey: true });
    expect(e.defaultPrevented).toBe(false);
    expect(handlers.onPage).not.toHaveBeenCalled();
  });

  it('scrolls to a section, closing the phone menu', () => {
    const { doc, press } = page(
      '<details class="ls-menu" open><summary>Menu</summary><a href="#s-visit">Visit</a></details><section id="s-visit"></section>',
    );
    const scroll = vi.fn();
    (doc.getElementById('s-visit') as HTMLElement).scrollIntoView = scroll;
    press(doc.querySelector('a')!);
    expect(scroll).toHaveBeenCalled();
    expect(doc.querySelector('details')!.hasAttribute('open')).toBe(false);
  });

  it('opens a link out of the site in a tab of its own', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const { doc, press } = page('<a href="https://example.com/">Out</a>');
    press(doc.querySelector('a')!);
    expect(open).toHaveBeenCalledWith('https://example.com/', '_blank', 'noopener,noreferrer');
  });

  it('sends no form: its button says forms are off', () => {
    const { doc, handlers, press } = page(
      '<form data-ls-preview-off=""><input name="email"><button type="submit">Send</button></form>',
    );
    const e = press(doc.querySelector('button')!);
    expect(e.defaultPrevented).toBe(true);
    expect(handlers.onFormTried).toHaveBeenCalledTimes(1);
    const submit = new Event('submit', { bubbles: true, cancelable: true });
    doc.querySelector('form')!.dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
    expect(handlers.onFormTried).toHaveBeenCalledTimes(2);
  });
});

describe('the forms notice', () => {
  it('shows when a form is tried, and goes', () => {
    vi.useFakeTimers();
    try {
      window.history.replaceState(null, '', '/site/abc/preview');
      render(<SitePreview />);
      expect(screen.queryByText(FORMS_NOTICE)).toBeNull();
      // The frame's document is the view's to wire; here its handler is called as a press on the form would.
      const f = document.querySelector<HTMLIFrameElement>('iframe[data-site-preview]')!;
      const doc = blankPage();
      doc.body.innerHTML = '<form><button type="submit">Send</button></form>';
      Object.defineProperty(f, 'contentDocument', { value: doc });
      act(() => {
        f.dispatchEvent(new Event('load'));
      });
      act(() => {
        doc
          .querySelector('button')!
          .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      });
      expect(screen.getByRole('status').textContent).toBe(FORMS_NOTICE);
      act(() => {
        vi.advanceTimersByTime(4100);
      });
      expect(screen.queryByText(FORMS_NOTICE)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Back to Editor', () => {
  it('closes the preview tab the editor opened', () => {
    const win = {
      opener: { closed: false, location: { origin: 'https://x' }, focus: vi.fn() },
      location: { origin: 'https://x', assign: vi.fn() },
      close: vi.fn(),
      closed: false,
    };
    backToEditor('abc', win as unknown as Window);
    expect(win.opener.focus).toHaveBeenCalled();
    expect(win.close).toHaveBeenCalled();
  });

  it('opens the editor in a preview opened on its own', () => {
    const win = {
      opener: null,
      location: { origin: 'https://x', assign: vi.fn() },
      close: vi.fn(),
    };
    backToEditor('abc', win as unknown as Window);
    expect(win.location.assign).toHaveBeenCalledWith('/site/abc');
    expect(win.close).not.toHaveBeenCalled();
  });
});
