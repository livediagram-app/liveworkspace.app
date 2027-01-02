import { describe, expect, it } from 'vitest';
import type { Site } from '@livesites/design/site';
import { isRemotePicture, pagesLine, publishContents } from './publish-checks';

type N = {
  id: string;
  type: string;
  name?: string;
  props: Record<string, unknown>;
  children?: N[];
};
const node = (
  id: string,
  type = 'stack',
  props: Record<string, unknown> = {},
  children: N[] = [],
): N => ({
  id,
  type,
  props,
  children,
});

const siteOf = (sections: unknown[], pages = [{ id: 'home', route: '/', title: 'Home' }]) =>
  ({ v: 1, settings: { name: 'Bakery' }, theme: {}, pages, sections }) as unknown as Site;

describe('pagesLine', () => {
  it('names up to three pages, then counts the rest', () => {
    expect(pagesLine(['Home'])).toBe('Home');
    expect(pagesLine(['Home', 'Menu'])).toBe('Home and Menu');
    expect(pagesLine(['Home', 'Menu', 'About'])).toBe('Home, Menu and About');
    expect(pagesLine(['Home', 'Menu', 'About', 'Visit', 'Jobs'])).toBe(
      'Home, Menu, About and 2 more',
    );
  });
});

describe('isRemotePicture', () => {
  it('is a web link that is not an uploaded picture', () => {
    expect(isRemotePicture('https://images.example.com/a.jpg')).toBe(true);
    expect(isRemotePicture('https://www.livesites.app/api/images/abc')).toBe(false);
    expect(isRemotePicture('data:image/png;base64,xx')).toBe(false);
    expect(isRemotePicture(undefined)).toBe(false);
  });
});

describe('publishContents', () => {
  it('stops a site with no pages', () => {
    const c = publishContents(siteOf([], []));
    expect(c.pages).toBe(0);
    expect(c.notes).toHaveLength(1);
    expect(c.notes[0]).toMatchObject({ code: 'no_pages', blocking: true });
  });

  it('says nothing for a tidy site', () => {
    const c = publishContents(
      siteOf([
        {
          id: 's1',
          pageId: 'home',
          kind: 'hero',
          root: node('r', 'section', {}, [
            node('p', 'image', { src: 'https://x.test/api/images/1', alt: 'Bread' }),
          ]),
        },
      ]),
    );
    expect(c).toEqual({ pages: 1, pagesLine: 'Home', notes: [] });
  });

  it('notes pictures linked from other websites and pictures with no description, with Show Me for one', () => {
    const c = publishContents(
      siteOf(
        [
          {
            id: 's1',
            pageId: 'menu',
            kind: 'hero',
            root: node('r', 'section', { bgSrc: 'https://cdn.test/bg.jpg' }, [
              node('p', 'image', { src: 'https://cdn.test/a.jpg', alt: 'Bread' }),
              node('q', 'image', { src: 'https://x.test/api/images/2' }),
            ]),
          },
        ],
        [
          { id: 'home', route: '/', title: 'Home' },
          { id: 'menu', route: '/menu', title: 'Menu' },
        ],
      ),
    );
    const remote = c.notes.find((n) => n.code === 'picture_remote')!;
    expect(remote.message).toMatch(/^2 pictures are linked from another website/);
    expect(remote.nodeId).toBeUndefined();
    const alt = c.notes.find((n) => n.code === 'alt_missing')!;
    expect(alt).toMatchObject({ route: '/menu', nodeId: 'q', blocking: false });
    expect(alt.message).toBe('A picture on /menu has no description for screen readers.');
  });

  it('says a link’s share picture that can’t be fetched is left out, not that it stops the publish', () => {
    const work = (extra: N[]) => ({
      id: 'w',
      pageId: 'home',
      kind: 'work',
      variant: 'work.grid',
      root: node('r', 'section', {}, [
        {
          ...node('i', 'stack', { link: { kind: 'url', url: 'https://acme.test/' } }, [
            node('p', 'image', { src: 'https://acme.test/opengraph-image.png', alt: 'Acme' }),
          ]),
          name: 'Item',
        },
        ...extra,
      ]),
    });
    const home = [{ id: 'home', route: '/', title: 'Home' }];
    const said = (extra: N[]) =>
      publishContents(siteOf([work(extra)], home)).notes.find((n) => n.code === 'picture_remote')!
        .message;
    expect(said([])).toMatch(
      /copied as you publish; a link’s picture that can’t be fetched is left out\.$/,
    );
    expect(said([node('q', 'image', { src: 'https://cdn.test/a.jpg', alt: 'Bread' })])).toMatch(
      /stops the publish, unless it is a link’s own, which is left out\.$/,
    );
  });

  it('notes links still on a social site’s placeholder home page, with Show Me for one', () => {
    const footer = (links: N[]) => ({
      id: 'f',
      pageId: '@footer',
      kind: 'footer',
      root: node('r', 'section', {}, links),
    });
    const one = publishContents(
      siteOf([
        footer([
          node('a', 'link', {
            text: 'Instagram',
            link: { kind: 'url', url: 'https://instagram.com/' },
          }),
          node('b', 'link', { text: 'Mine', link: { kind: 'url', url: 'https://x.com/bakery' } }),
        ]),
      ]),
    );
    expect(one.notes).toEqual([
      {
        code: 'link_placeholder',
        route: '/',
        nodeId: 'a',
        message:
          'A link on the home page still goes to a placeholder, a social site’s home page. Point it at your own page.',
        blocking: false,
      },
    ]);
    const two = publishContents(
      siteOf([
        footer([
          node('a', 'link', { link: { kind: 'url', url: 'https://instagram.com/' } }),
          node('b', 'button', { link: { kind: 'url', url: 'https://www.tiktok.com' } }),
        ]),
      ]),
    );
    expect(two.notes[0]).toMatchObject({ code: 'link_placeholder', route: null });
    expect(two.notes[0]!.nodeId).toBeUndefined();
    expect(two.notes[0]!.message).toMatch(/^2 links still go to a placeholder/);
  });

  describe('with a Contact form', () => {
    const site = siteOf([
      {
        id: 'c1',
        pageId: 'home',
        kind: 'contact',
        root: node('cr', 'section', {}, [node('f', 'field', { text: 'Name' })]),
      },
    ]);
    it('says nothing of one whose answers are sent, or before anything is known', () => {
      expect(publishContents(site).notes).toEqual([]);
      expect(publishContents(site, [{ section: 'c1', sends: true, unsent: 0 }]).notes).toEqual([]);
    });
    it('notes one sent to nobody, on its form, and never stops the publish', () => {
      expect(publishContents(site, [{ section: 'c1', sends: false, unsent: 0 }]).notes).toEqual([
        {
          code: 'contact_unsent',
          route: '/',
          nodeId: 'cr',
          message: expect.stringMatching(
            /^The form on .+ isn’t sent to anyone\. Its answers are only kept in Enquiries\.$/,
          ),
          blocking: false,
        },
      ]);
    });
    it('says how many answers wait, of every form together', () => {
      const waiting = (...unsent: number[]) =>
        publishContents(
          site,
          unsent.map((n, i) => ({ section: `s${i}`, sends: true, unsent: n })),
        ).notes;
      expect(waiting(1, 2)).toEqual([
        {
          code: 'enquiries_waiting',
          route: null,
          message: '3 answers are waiting in Enquiries. They were kept, not sent.',
          blocking: false,
        },
      ]);
      expect(waiting(1)[0]!.message).toBe(
        '1 answer is waiting in Enquiries. It was kept, not sent.',
      );
    });
  });

  it('notes a connected section with nothing connected yet, and not one that is', () => {
    const c = publishContents(
      siteOf(
        [
          { id: 'd1', pageId: 'book', kind: 'diagram', root: node('dr', 'section') },
          {
            id: 'd2',
            pageId: 'book',
            kind: 'diagram',
            source: { kind: 'diagram', itemId: 'dg1', tabId: 't1' },
            root: node('dr2', 'section'),
          },
        ],
        [
          { id: 'home', route: '/', title: 'Home' },
          { id: 'book', route: '/book', title: 'Book' },
        ],
      ),
    );
    expect(c.notes).toEqual([
      expect.objectContaining({
        code: 'connected_unlinked',
        route: '/book',
        nodeId: 'dr',
        message:
          'The Diagrams section on /book isn’t connected yet, so visitors see “Nothing to show yet”. Connect it or remove it.',
        blocking: false,
      }),
    ]);
  });
});
