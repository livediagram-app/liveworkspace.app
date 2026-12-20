import { describe, expect, it } from 'vitest';
import { buildSite } from './build';
import { bakeryInput } from './testing/build-input';
import { bakerySite } from './testing/fixture-site';

const blocking = (problems: { blocking: boolean; code: string }[]) =>
  problems.filter((p) => p.blocking).map((p) => p.code);

describe('checks before a publish', () => {
  it('refuses a password field on a free address and allows it on a custom domain', async () => {
    const site = bakerySite();
    const visit = site.sections.find((s) => s.id === 'visit1')!;
    visit.root.children!.push({
      id: 'pw',
      type: 'field',
      props: { text: 'Password', fieldKind: 'text' },
    });
    const free = await buildSite(bakeryInput({}, site));
    const problem = free.problems.find((p) => p.code === 'form_password')!;
    expect(problem).toMatchObject({ route: '/visit', nodeId: 'pw', blocking: true });
    expect(problem.message).toBe(
      "Published forms can't ask for passwords. Remove the Password field on /visit.",
    );
    const custom = await buildSite(bakeryInput({ free: false }, bakerySite()));
    expect(blocking(custom.problems)).toEqual([]);
  });

  it('refuses card fields on a free address', async () => {
    const site = bakerySite();
    site.sections
      .find((s) => s.id === 'visit1')!
      .root.children!.push({
        id: 'cc',
        type: 'field',
        props: { text: 'Card number', fieldKind: 'text' },
      });
    const { problems } = await buildSite(bakeryInput({}, site));
    expect(blocking(problems)).toEqual(['form_card']);
  });

  it('refuses a link to a page the site does not have, and warns for a collection route', async () => {
    const site = bakerySite();
    const hero = site.sections.find((s) => s.id === 'hero')!;
    const col = hero.root.children![0]!.children![0]!;
    col.children!.push({
      id: 'bad',
      type: 'link',
      props: { text: 'Gone', link: { kind: 'url', url: '/nowhere' } },
    });
    col.children!.push({
      id: 'soon',
      type: 'link',
      props: { text: 'Story', link: { kind: 'url', url: '/journal/why-2am' } },
    });
    const { problems } = await buildSite(bakeryInput({}, site));
    const broken = problems.filter((p) => p.code === 'link_broken');
    expect(broken.map((p) => [p.nodeId, p.blocking])).toEqual([
      ['bad', true],
      ['soon', false],
    ]);
    expect(broken[0]!.message).toBe(
      "A link on the home page goes to /nowhere, which isn't a page of this site. Point it at one of your pages.",
    );
  });

  it('drops a link that runs code, and warns', async () => {
    const site = bakerySite();
    site.sections
      .find((s) => s.id === 'menu1')!
      .root.children!.push({
        id: 'js',
        type: 'link',
        props: { text: 'Click', link: { kind: 'url', url: 'javascript:alert(1)' } },
      });
    const { files, problems } = await buildSite(bakeryInput({}, site));
    expect(problems.find((p) => p.code === 'link_unsafe')).toMatchObject({
      nodeId: 'js',
      blocking: false,
    });
    expect(files.find((f) => f.path === 'menu/index.html')!.body).not.toContain('javascript:');
  });

  it('refuses a picture it could not fetch, and warns for one without words', async () => {
    const site = bakerySite();
    const menu = site.sections.find((s) => s.id === 'menu1')!;
    menu.root.children!.push({
      id: 'lost',
      type: 'image',
      props: { src: '/api/images/lost?d=site-1', alt: 'x' },
    });
    menu.root.children!.push({
      id: 'mute',
      type: 'image',
      props: { src: '/api/images/img-card?d=site-1' },
    });
    const { problems } = await buildSite(bakeryInput({}, site));
    expect(problems.find((p) => p.code === 'picture_missing')).toMatchObject({
      nodeId: 'lost',
      blocking: true,
    });
    expect(problems.find((p) => p.code === 'alt_missing')).toMatchObject({
      nodeId: 'mute',
      blocking: false,
    });
  });

  it('warns when a page has two main headings', async () => {
    const site = bakerySite();
    site.sections
      .find((s) => s.id === 'menu1')!
      .root.children!.push({
        id: 'h1b',
        type: 'text',
        props: { text: 'Another', textStyle: 'h1' },
      });
    const { problems } = await buildSite(bakeryInput({}, site));
    expect(problems.find((p) => p.code === 'h1_count')!.message).toBe(
      '/menu has 2 main headings. Make one of them a smaller heading.',
    );
  });

  it('refuses a site with no pages', async () => {
    const site = bakerySite();
    site.pages = [];
    const { problems } = await buildSite(bakeryInput({}, site));
    expect(blocking(problems)).toEqual(['no_pages']);
  });
});
