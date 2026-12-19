import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { metadata as root } from '../layout';
import sitemap from '../sitemap';
import GoodbyePage, { metadata } from './page';

// Sorry to See You Go (liveworkspace/docs/specs/010-site/site.md "Sorry to See You Go"; Work Tracker 1759): where every
// Delete Account ends. Warm and short, the way back and the way to tell us why, for anyone, kept out of search.
describe('the Sorry to See You Go page', () => {
  // Both renders happen once, as the file is collected, so no test's own time budget carries a render: on a busy
  // runner the second render inside the test hit the 5s timeout.
  const html = renderToStaticMarkup(<GoodbyePage />);
  const again = renderToStaticMarkup(<GoodbyePage />);
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  it('says the account is deleted, and thanks them', () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Sorry to see you go<\/h1>/);
    expect(text).toContain('Your liveworkspace account is deleted');
    expect(text).toContain('Thank you for the time you spent with us.');
  });

  it('says they can come back anytime, with Sign Up', () => {
    expect(text).toContain('Come back anytime');
    expect(html).toMatch(/<a href="\/sign-up"[^>]*>(<span[^>]*>)*Sign Up/);
  });

  it('invites them to say why through the contact form, its Subject filled in, in a new tab', () => {
    expect(text).toContain('Tell us why you left');
    const link = html.match(
      /<a href="([^"]+)" target="_blank" rel="noopener"[^>]*>(<span[^>]*>)*Tell Us Why/,
    );
    expect(link).not.toBeNull();
    const url = new URL(link![1]!.replace(/&amp;/g, '&'));
    expect(`${url.origin}${url.pathname}`).toBe(
      'https://www.liveplanner.app/form/90Bgj5sY9eTpVrjhx9tTZj',
    );
    // The form's Subject question, pre-filled.
    expect(url.searchParams.get('q.q-aeeyou')).toBe('I deleted my account');
  });

  it('leads home, and draws every app’s mark', () => {
    expect(html).toMatch(/<a href="\/"[^>]*>Go to the Home Page<\/a>/);
    expect(html.match(/<svg/g)?.length ?? 0).toBeGreaterThanOrEqual(6);
  });

  it('reads no account: nothing on it depends on who opens it', () => {
    expect(again).toBe(html);
    expect(text).not.toMatch(/@|user_/);
  });

  it('has its own title, is never indexed, claims no share card, and is not in the sitemap', () => {
    expect(metadata.title).toBe('Sorry to see you go · liveworkspace');
    expect(metadata.title).not.toBe(root.title);
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.openGraph).toBeNull();
    expect(sitemap().some((entry) => entry.url.includes('/goodbye'))).toBe(false);
  });
});
