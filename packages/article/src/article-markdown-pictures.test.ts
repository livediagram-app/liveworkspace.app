import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { ArticleBlock, ArticleFlow, ArticleZoneBlock } from './article-flow';
import { articleFromMarkdown, articleToMarkdown } from './article-markdown-io';
import {
  markdownPictures,
  pictureMarkdown,
  pictureOfLine,
  withPictureSources,
  withPicturesOnOwnLines,
} from './article-markdown-pictures';

const ID = '3f9c2a71-0b1d-4e5f-8a9b-0c1d2e3f4a5b';
const takes = (src: string) => /^https:\/\//.test(src) || src === ID;

describe('pictureOfLine', () => {
  it('reads a line that is one picture alone', () => {
    expect(pictureOfLine(`  ![The welcome email](${ID})  `, takes)).toEqual({
      alt: 'The welcome email',
      src: ID,
    });
  });

  it('releases escapes in the alt', () => {
    expect(pictureOfLine(`![a \\] b \\\\ c](${ID})`, takes)).toEqual({
      alt: 'a ] b \\ c',
      src: ID,
    });
  });

  it('reads no picture from other writing, a source it does not take, or a broken one', () => {
    expect(pictureOfLine(`See ![x](${ID})`, takes)).toBeNull();
    expect(pictureOfLine('![x](images/x.png)', takes)).toBeNull();
    expect(pictureOfLine('![x]( )', takes)).toBeNull();
    expect(pictureOfLine('![x](https://a b)', takes)).toBeNull();
    expect(pictureOfLine('![x]https://a)', takes)).toBeNull();
    expect(pictureOfLine('![x', takes)).toBeNull();
    expect(pictureOfLine(`![a](${ID}) ![b](${ID})`, takes)).toBeNull();
  });
});

describe('markdownPictures', () => {
  it('finds every picture outside code, in order, an escaped one aside', () => {
    const md = [
      `![one](https://example.com/1.png) and ![two](${ID})`,
      '```',
      '![code](https://example.com/code.png)',
      '```',
      '\\![escaped](https://example.com/e.png)',
      '![path](x.png) [link](https://example.com)',
    ].join('\n');
    expect(markdownPictures(md, takes)).toEqual([
      { alt: 'one', src: 'https://example.com/1.png' },
      { alt: 'two', src: ID },
    ]);
  });

  it('stays linear on long runs of openers', () => {
    const worst = ['![', '![x](', '![x]', '](', '!['.repeat(3) + ']'].map((s) => s.repeat(20_000));
    const took = cpuMsOf(() => {
      for (const line of worst) {
        markdownPictures(line, takes);
        withPicturesOnOwnLines([line], takes);
        withPictureSources(line, takes, (s) => s);
      }
    });
    expect(took).toBeLessThan(cpuBudgetMs(250));
  });
});

describe('pictureMarkdown', () => {
  it('escapes the alt so it reads back as written', () => {
    const md = pictureMarkdown({ alt: 'a [b]\nc \\ d', src: ID });
    expect(md).toBe(`![a \\[b\\] c \\\\ d](${ID})`);
    expect(pictureOfLine(md, takes)).toEqual({ alt: 'a [b] c \\ d', src: ID });
  });
});

describe('withPicturesOnOwnLines', () => {
  it('moves a picture inside writing to follow its block, and leaves the rest', () => {
    const lines = [
      `Intro ![shot](${ID}) more`,
      'same paragraph',
      '',
      `![alone](${ID})`,
      `- item ![p](https://example.com/p.png)`,
      '```',
      `x ![c](${ID})`,
      '```',
      `![path](x.png) stays`,
    ];
    expect(withPicturesOnOwnLines(lines, takes)).toEqual([
      'Intro  more',
      'same paragraph',
      '',
      `![shot](${ID})`,
      '',
      '',
      `![alone](${ID})`,
      '- item ',
      '',
      '![p](https://example.com/p.png)',
      '',
      '```',
      `x ![c](${ID})`,
      '```',
      `![path](x.png) stays`,
    ]);
  });

  it('leaves the words of a link that was only a picture', () => {
    expect(
      withPicturesOnOwnLines(
        [`[![a \\[b\\]](${ID})](https://x.y) [![](${ID})](https://z.y)`],
        takes,
      ),
    ).toEqual([
      `[a \\[b\\]](https://x.y) [${ID}](https://z.y)`,
      '',
      `![a \\[b\\]](${ID})`,
      `![](${ID})`,
      '',
    ]);
  });

  it('drops a line left empty once its pictures move', () => {
    expect(withPicturesOnOwnLines([`![a](${ID})![b](${ID})`], takes)).toEqual([
      '',
      `![a](${ID})`,
      `![b](${ID})`,
      '',
    ]);
  });
});

describe('withPictureSources', () => {
  it('renames each source it takes outside code, the alt untouched', () => {
    const md = [
      'A ![x \\] y](https://example.com/a.png) b ![z](https://example.com/b.png)',
      '```',
      '![c](https://example.com/a.png)',
      '```',
      '![p](x.png)',
    ].join('\n');
    expect(withPictureSources(md, takes, (s) => (s.endsWith('a.png') ? 'ID-A' : 'ID-B'))).toBe(
      [
        'A ![x \\] y](ID-A) b ![z](ID-B)',
        '```',
        '![c](https://example.com/a.png)',
        '```',
        '![p](x.png)',
      ].join('\n'),
    );
  });
});

describe('articleFromMarkdown with a picture reader', () => {
  const zone = (id: string): ArticleZoneBlock => ({
    id,
    type: 'zone',
    zone: 'object',
    width: 100,
    height: 50,
  });
  const current: ArticleFlow = { blocks: [zone('z-old')] };
  const reader = {
    takes,
    block: (p: { alt: string; src: string }, fresh: () => string): ArticleBlock | null =>
      p.src === ID ? zone('z-old') : p.alt === 'skip' ? null : zone(fresh()),
  };

  it('places each picture as a block of its own, keeping a zone of the article once', () => {
    const read = articleFromMarkdown(
      [
        'Before',
        `![kept](${ID})`,
        `![again](${ID})`,
        'Text ![new](https://example.com/n.png) after',
        '',
        '![skip](https://example.com/s.png)',
      ].join('\n'),
      current,
      { picture: reader },
    );
    if (!('blocks' in read)) throw new Error('refused');
    expect(read.blocks.map((b) => b.type)).toEqual([
      'paragraph',
      'zone',
      'paragraph',
      'zone',
      'paragraph',
    ]);
    expect(read.keptZones).toEqual(['z-old']);
    expect(read.droppedZones).toEqual([]);
    expect(read.blocks[3]!.id).not.toBe('z-old');
    const last = read.blocks[4]!;
    expect('runs' in last && last.runs.map((r) => r.text).join('')).toContain('skip');
  });

  it('reads a picture as text without a reader, as before', () => {
    const read = articleFromMarkdown(`![shot](${ID})`);
    if (!('blocks' in read)) throw new Error('refused');
    expect(read.blocks).toHaveLength(1);
    expect(read.blocks[0]!.type).toBe('paragraph');
  });
});

describe('articleToMarkdown with a zone writer', () => {
  it('words a zone as the writer says, else as its zone line', () => {
    const flow: ArticleFlow = {
      blocks: [
        { id: 'a', type: 'zone', zone: 'object', width: 1, height: 1 },
        { id: 'b', type: 'zone', zone: 'object', width: 1, height: 1 },
      ],
    };
    const md = articleToMarkdown(flow, {
      zone: (z) => (z.id === 'a' ? pictureMarkdown({ alt: 'A', src: ID }) : null),
    });
    expect(md).toBe(`![A](${ID})\n\n[zone b]\n`);
  });
});
