import { describe, expect, it } from 'vitest';
import { run } from '../main';
import { fakeGit, type FakeRepo } from '../testing/fake-git';
import { fakeIo } from '../testing/fake-io';
import { arrow, box, image, mirrorText, tab } from '../testing/review-fixtures';

// `link review` (docs/specs/027-repositories/blueprints/link-review.md): offline, from git alone, real PNGs at
// scale 2, each named by a hash of its drawing.

const PNG = [0x89, 0x50, 0x4e, 0x47];
const flowBefore = tab('flow', 'Flow', [
  box('a', 'Cart', 0),
  box('b', 'Pay', 200),
  arrow('x', 'a', 'b'),
]);
const flowAfter = tab('flow', 'Flow', [
  box('a', 'Cart', 0),
  box('b', 'Pay now', 200),
  box('c', 'Done', 400),
]);
const one = (id: string, label: string) => tab(id, 'Same', [box('s', label, 0)]);

const repo: FakeRepo = {
  commits: {
    base: {
      'docs/shop.livediagram.json': mirrorText('d1', 'Shop', [flowBefore]),
      'docs/gone.livediagram.json': mirrorText('d2', 'Gone', [one('g', 'G')]),
      'docs/fixed.livediagram.json': '{ broken',
      'docs/conflict.livediagram.json': mirrorText('d4', 'Conflict', [one('c', 'C')]),
    },
    head: {
      'docs/shop.livediagram.json': mirrorText('d1', 'Shop', [flowAfter]),
      'docs/fixed.livediagram.json': mirrorText('d3', 'Fixed', [one('f', 'F')]),
      'docs/conflict.livediagram.json': '<<<<<<< ours\n=======\n>>>>>>> theirs\n',
      'docs/plain.livediagram.json': '{"kind":"something else"}',
      'docs/twin.livediagram.json': mirrorText('d1', 'Shop', [flowAfter]),
      'README.md': 'changed',
    },
  },
  refs: { main: 'base', HEAD: 'head' },
  mergeBase: 'base',
};

async function review(argv: string[], r: FakeRepo = repo) {
  const { tool, toolBytes } = fakeGit(r);
  const io = fakeIo({ tool, toolBytes, env: { LIVEDIAGRAM_DEBUG: '1' } });
  const code = await run(['link', 'review', ...argv], io);
  return { code, io, out: io.out(), err: io.err() };
}

describe('link review', () => {
  it('draws each changed tab before and after, writes the comment, and sends nothing', async () => {
    const { code, io, out, err } = await review([
      'main',
      '--image-url',
      'https://x/{file}?raw=true',
    ]);
    expect(code).toBe(0);
    expect(io.requests).toEqual([]);
    const lines = out.trim().split('\n');
    expect(lines[0]).toBe('livediagram-review/comment.md');
    expect(
      lines
        .slice(1)
        .every((l) => /^livediagram-review\/[0-9a-f]{16}\.png {2}\d+×\d+ · \d+ KB$/.test(l)),
    ).toBe(true);
    // Shop's Flow before and after, Fixed's (its base copy no mirror file) and Gone's single side.
    expect(lines).toHaveLength(5);
    for (const line of lines.slice(1)) {
      const path = `/work/${line.split('  ')[0]}`;
      expect([...io.byteMap.get(path)!.slice(0, 4)]).toEqual(PNG);
    }
    expect(lines.some((l) => l.includes('  448×286 · '))).toBe(true);
    const comment = io.fileMap.get('/work/livediagram-review/comment.md')!.data;
    expect(comment).toContain('3 tabs changed in 3 documents.');
    expect(comment).toContain('![Flow after](https://x/');
    expect(comment).toContain('`docs/fixed.livediagram.json` · new file');
    expect(comment).toContain('`docs/gone.livediagram.json` · file removed');
    expect(comment).toContain('- `docs/conflict.livediagram.json` (has conflict markers)');
    expect(comment).toContain('- `docs/plain.livediagram.json` (not a livediagram document)');
    expect(comment).toContain(
      '- `docs/twin.livediagram.json` (same document as docs/shop.livediagram.json)',
    );
    expect(err).toContain('[review] range base head files 6');
    expect(err).toContain('[review] skipped conflicted');
    expect(err).toContain('[review] skipped invalid');
    expect(err).toContain('[review] skipped duplicate');
    expect(err).toContain('[review] tab d1 flow changed +1 ~1 -1');
    expect(err).not.toContain('Pay now');
  });

  it('answers counts as JSON, writes where --out says, and links bare names without --image-url', async () => {
    const { io, out } = await review(['--json', 'main', 'HEAD', '--out', '/tmp/r']);
    const json = JSON.parse(out) as { pictures: unknown[] };
    expect(json).toMatchObject({
      comment: '/tmp/r/comment.md',
      documents: 3,
      tabs: 3,
      drawn: 3,
      listed: 0,
      skipped: 3,
    });
    expect(json.pictures).toHaveLength(4);
    expect(io.fileMap.get('/tmp/r/comment.md')!.data).toMatch(
      /!\[Flow after\]\([0-9a-f]{16}\.png\)/,
    );
  });

  it('draws at most ten tabs, names a repeated drawing once, and lists the rest', async () => {
    const many = Array.from({ length: 12 }, (_, i) => one(`t${i}`, 'Same box'));
    const r: FakeRepo = {
      commits: {
        base: {},
        head: { 'm.livediagram.json': mirrorText('d9', 'Many', many) },
      },
      refs: { main: 'base', HEAD: 'head' },
      mergeBase: 'base',
    };
    const { out, err, io } = await review(['--json', 'main'], r);
    expect(JSON.parse(out)).toMatchObject({ tabs: 12, drawn: 10, listed: 2, pictures: [{}] });
    expect(err).toContain('[review] capped 2');
    expect(io.fileMap.get('/work/livediagram-review/comment.md')!.data).toContain(
      '2 more tabs not drawn',
    );
  });

  describe('changes the pictures do not show', () => {
    const reviewed = async (before: Parameters<typeof tab>, after: Parameters<typeof tab>) => {
      const file = (t: Parameters<typeof tab>) => ({
        'd.livediagram.json': mirrorText('d1', 'Shop', [tab(...t), tab('next', 'Orders', [])]),
      });
      const { out, err, io } = await review(['--json', 'main'], {
        commits: { base: file(before), head: file(after) },
        refs: { main: 'base', HEAD: 'head' },
        mergeBase: 'base',
      });
      const comment = io.fileMap.get('/work/livediagram-review/comment.md')!.data;
      return { json: JSON.parse(out) as { pictures: unknown[] }, err, comment };
    };
    const [cart, pay] = [box('a', 'Cart', 0), box('b', 'Pay', 200)];
    const noted = (el: typeof cart, note: string) => ({ ...el, note }) as typeof cart;

    it('shows one picture for a change to a note alone, and says what changed', async () => {
      const { json, err, comment } = await reviewed(
        ['f', 'Flow', [noted(cart, 'photo storage limit'), pay]],
        ['f', 'Flow', [noted(cart, 'file storage limit'), pay]],
      );
      expect(json).toMatchObject({ tabs: 1, drawn: 1, listed: 0 });
      expect(json.pictures).toHaveLength(1);
      expect(comment.match(/!\[/g)).toHaveLength(1);
      expect(comment).toContain(
        "doesn't show in it:\n\n- **Cart**, note: photo storage limit, now file storage limit\n",
      );
      expect(err).toContain('[review] details d1 f 1 same');
      expect(err).not.toContain('storage');
    });

    it('keeps two pictures of a mixed change, and lists only what they cannot show', async () => {
      const link = { kind: 'tab', tabId: 'next' };
      const { err, comment } = await reviewed(
        ['f', 'Flow', [cart, pay]],
        ['f', 'Flow', [{ ...cart, link } as typeof cart, { ...pay, label: 'Pay now' }]],
      );
      expect(comment.match(/!\[/g)).toHaveLength(2);
      expect(comment).toContain(
        "Changes these pictures don't show:\n\n- **Cart**, link added: tab Orders\n\n",
      );
      expect(comment).not.toContain('Pay');
      expect(err).toMatch(/details d1 f 1\n/);
    });

    it('sees two drawings with one look: a new stacking order with nothing overlapping', async () => {
      const { json, comment } = await reviewed(
        ['f', 'Flow', [cart, pay]],
        ['f', 'Flow', [pay, cart]],
      );
      expect(json.pictures).toHaveLength(2);
      expect(comment.match(/!\[/g)).toHaveLength(1);
      expect(comment).toContain('- Stacking order changed\n');
    });
  });

  describe('images', () => {
    // The smallest header the renderer's size check reads, `width` telling two apart.
    const png = (width: number, side = 1) => {
      const bytes = new Uint8Array(64);
      bytes.set([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52,
      ]);
      new DataView(bytes.buffer).setUint32(16, width);
      new DataView(bytes.buffer).setUint32(20, side);
      return bytes;
    };
    const HOST = 'https://www.livediagram.app';
    const [OLD, NEW] = ['0123456789abcdef.png', 'fedcba9876543210.png'];
    const PATH = 'docs/shop.livediagram.json';
    const DIR = 'docs/shop.images';
    const shop = (elements: Parameters<typeof tab>[2], images?: Parameters<typeof mirrorText>[4]) =>
      mirrorText('d1', 'Shop', [tab('flow', 'Flow', elements)], HOST, images);
    const repoOf = (base: FakeRepo['commits'][string], head: FakeRepo['commits'][string]) => ({
      commits: { base, head },
      refs: { main: 'base', HEAD: 'head' },
      mergeBase: 'base',
    });
    const commentOf = async (r: FakeRepo) => {
      const result = await review(['main'], r);
      expect(result.code).toBe(0);
      expect(result.io.requests).toEqual([]);
      return {
        ...result,
        comment: result.io.fileMap.get('/work/livediagram-review/comment.md')!.data,
      };
    };

    it('draws a swapped image as it was at each commit, and outlines it as changed', async () => {
      const r = repoOf(
        { [PATH]: shop([image('i', 'old')], { old: { file: OLD } }), [`${DIR}/${OLD}`]: png(4) },
        { [PATH]: shop([image('i', 'new')], { new: { file: NEW } }), [`${DIR}/${NEW}`]: png(8) },
      );
      const { comment, out, err } = await commentOf(r);
      expect(comment).toContain('0 added, 1 changed, 0 removed');
      expect(comment).not.toContain('placeholder');
      expect(err).not.toContain('placeholders');
      expect(out.trim().split('\n')).toHaveLength(3);
    });

    it('uses the other commit’s copy where one commit saved none, on either side', async () => {
      const label = (text: string) => [
        image('i', 'logo', { alt: 'logo.png' }),
        box('a', text, 200),
      ];
      const saved = { logo: { file: OLD } };
      for (const r of [
        repoOf(
          { [PATH]: shop(label('A')) },
          { [PATH]: shop(label('B'), saved), [`${DIR}/${OLD}`]: png(4) },
        ),
        repoOf(
          { [PATH]: shop(label('A'), saved), [`${DIR}/${OLD}`]: png(4) },
          { [PATH]: shop(label('B'), { logo: { skipped: 'missing' } }) },
        ),
      ])
        expect((await commentOf(r)).comment).not.toContain('placeholder');
    });

    it('draws a placeholder and says why for each image it cannot show, a file saved before images included', async () => {
      const ids = ['unsaved', 'large', 'gone', 'uncommitted', 'huge', 'text', 'pixels'];
      const elements = [
        ...ids.map((id) => image(id, id, { alt: `${id}.png` })),
        image('unnamed', 'unnamed'),
        image('empty', null),
        box('a', 'New', 200),
      ];
      const names = ['0', '1', '2', '3'].map((c) => `${c.repeat(16)}.png`);
      const r = repoOf(
        {},
        {
          [PATH]: shop(elements, {
            large: { skipped: 'too-large' },
            gone: { skipped: 'missing' },
            uncommitted: { file: names[0]! },
            huge: { file: names[1]! },
            text: { file: names[2]! },
            pixels: { file: names[3]! },
          }),
          [`${DIR}/${names[1]}`]: new Uint8Array(1024 * 1024 + 1),
          [`${DIR}/${names[2]}`]: new TextEncoder().encode('<html>not a picture'),
          [`${DIR}/${names[3]}`]: png(20_000, 20_000),
        },
      );
      const { comment, err } = await commentOf(r);
      expect(comment).toContain('- unsaved.png, Image: not saved in the repository: set');
      expect(comment).toContain('- large.png, huge.png: too large, over 1 MB\n');
      expect(comment).toContain('- gone.png: no longer in livediagram\n');
      expect(comment).toContain('- uncommitted.png: its saved file is not in the commit');
      expect(comment).toContain('- text.png: not a PNG, JPEG, WebP or GIF\n');
      expect(comment).toContain('- pixels.png: more image than one picture can hold\n');
      expect(err).toContain('[review] placeholders d1 flow after 8');
    });

    it('draws a placeholder for an image git finds but cannot read', async () => {
      const r = repoOf(
        {},
        { [PATH]: shop([image('i', 'x')], { x: { file: OLD } }), [`${DIR}/${OLD}`]: png(4) },
      );
      const { comment } = await commentOf({ ...r, bytesFail: true });
      expect(comment).toContain('- Image: its saved file is not in the commit');
    });
  });

  it('refuses a bad ref with exit 2 and runs without git refused alike', async () => {
    const bad = await review(['nope']);
    expect(bad.code).toBe(2);
    expect(bad.err).toContain('git cannot find the commit "nope"');
    const usage = await review(['main', '--image-url', 'https://x/']);
    expect(usage.code).toBe(2);
    expect(usage.err).toContain('needs {file}');
  });
});
