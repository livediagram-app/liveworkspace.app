// An agent's set_media links (docs/specs/030-site/video-and-embeds.md "AI tools"): one of our own files is made public
// only when the agent says so, by someone allowed to share it, on a link of the site's own.
import type { SiteChange } from '@livesites/api-schema';
import { applySiteChanges } from '@livesites/edit-operations';
import type { Tab } from '@livesites/design';
import { IndexError } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import { findAgentMedia } from './agent';

const LINK = 'https://www.liveplanner.app/project/shared?s=EDITCODE';
const index = () => ({
  resolveShare: vi.fn(async () => ({
    item: { id: 'plan-1', app: 'liveplanner', title: 'Launch Plan' },
  })),
  getItem: vi.fn(async () => ({
    item: { id: 'plan-1', app: 'liveplanner', title: 'Launch Plan' },
  })),
  createShareLink: vi.fn(async () => ({ link: { code: 'SITECODE' } })),
});
const find = (changes: SiteChange[], idx: unknown) =>
  findAgentMedia(changes, { siteId: 'site-1', index: idx as never });
const set = (more: object = {}): SiteChange => ({
  op: 'set_media',
  section: '@new',
  url: LINK,
  ...more,
});

describe('one of our own files', () => {
  it('needs make_public, said in words, before any link is made', async () => {
    const idx = index();
    const out = await find([set()], idx);
    expect(out).toMatchObject({ refusal: { code: 'media_needs_public', change: 0 }, made: [] });
    expect(idx.createShareLink).not.toHaveBeenCalled();
  });

  it('is embedded by the site’s own link, never the one pasted', async () => {
    const idx = index();
    const out = await find([set({ make_public: true, tab: 'tab-1' })], idx);
    expect(idx.createShareLink).toHaveBeenCalledWith('plan-1', {
      siteId: 'site-1',
      tabId: 'tab-1',
    });
    expect(out.made).toEqual(['SITECODE']);
    expect(JSON.stringify('media' in out && [...out.media])).not.toContain('EDITCODE');
  });

  it('is refused for someone who may not share it', async () => {
    const idx = index();
    idx.createShareLink.mockRejectedValue(new IndexError(403, 'forbidden'));
    expect(await find([set({ make_public: true })], idx)).toMatchObject({
      refusal: { code: 'media_not_shareable' },
      made: [],
    });
  });
});

describe('set_media on a site', () => {
  const tab = { id: 't', name: 'Site', elements: [] } as unknown as Tab;
  const run = async (changes: SiteChange[]) => {
    const found = await find(changes, index());
    if ('refusal' in found) throw new Error(found.refusal.message);
    return applySiteChanges(tab, changes, { links: { formHref: (c) => c }, media: found.media });
  };

  it('adds a video, changes it, and takes it off', async () => {
    const start: SiteChange[] = [
      { op: 'start', blank: true, name: 'Bakery' },
      { op: 'add_section', variant: 'video.stage' },
    ];
    const added = await run([
      ...start,
      {
        op: 'set_media',
        section: '@new',
        url: 'https://cdn.example.com/tour.mp4',
        title: 'Tour',
        start: '1:30',
      },
      { op: 'set_media', section: '@new', title: 'The Tour', large: true },
    ]);
    expect(added).toMatchObject({
      lines: expect.arrayContaining([
        expect.stringContaining('video https://cdn.example.com/tour.mp4'),
      ]),
    });
    expect(JSON.stringify(added)).toContain('"title":"The Tour","start":90,"large":true');
    const off = await run([
      ...start,
      { op: 'set_media', section: '@new', url: 'https://cdn.example.com/tour.mp4' },
      { op: 'set_media', section: '@new', remove: true },
    ]);
    expect(JSON.stringify('tab' in off && off.tab)).not.toContain('tour.mp4');
  });

  it('puts a live file on a page, and says it is public', async () => {
    const out = await run([
      { op: 'start', blank: true, name: 'Bakery' },
      { op: 'add_section', variant: 'embed.wide' },
      set({ make_public: true, height: 700 }),
    ]);
    expect(JSON.stringify(out)).toContain('"code":"SITECODE"');
    expect(JSON.stringify(out)).toContain('public to anyone who visits the site');
    expect(JSON.stringify(out)).toContain('"mediaHeight":700');
  });

  it('is not set through set_node', async () => {
    const out = await run([
      { op: 'start', blank: true, name: 'Bakery' },
      { op: 'add_section', variant: 'embed.wide' },
      { op: 'set_node', section: '@new', node: 'x', props: { embed: {} } },
    ]);
    expect(out).toHaveProperty('refusal');
  });
});
