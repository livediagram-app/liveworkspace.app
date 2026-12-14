import { describe, expect, it } from 'vitest';
import { cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { AiTextBlock } from '@livedocuments/api-schema';
import { linkIdsOf, mergeSpans, readMarkup, toMarkup, toWireBlocks } from './text-markup';

describe('toMarkup', () => {
  it('writes marks as tags, links as numbered tokens and lists as prefixes', () => {
    const blocks: AiTextBlock[] = [
      { spans: [{ text: 'Our ' }, { text: 'revenue', marks: ['bold'] }, { text: ' grew' }] },
      { list: 'bullet', spans: [{ text: 'See ' }, { text: 'the report', link: 'https://r.test' }] },
      { list: 'numbered', spans: [{ text: 'One' }] },
      { list: 'numbered', spans: [{ text: 'Two', marks: ['italic', 'bold'] }] },
      { list: 'todo', spans: [{ text: 'Call', marks: ['strike'] }] },
    ];
    const { markup, links, linkTexts } = toMarkup(blocks);
    expect(markup).toBe(
      [
        'Our <b>revenue</b> grew',
        '- See <a1>the report</a1>',
        '1. One',
        '2. <b><i>Two</i></b>',
        '[ ] <s>Call</s>',
      ].join('\n'),
    );
    expect(links).toEqual(['https://r.test']);
    expect(linkTexts).toEqual(['the report']);
  });

  it('keeps one link over spans of different marks, and numbers each link', () => {
    const { markup, links, linkTexts } = toMarkup([
      {
        spans: [
          { text: 'a', link: 'https://a.test' },
          { text: 'b', link: 'https://a.test', marks: ['code'] },
          { text: 'c', link: 'https://c.test', marks: ['underline'] },
          { text: '' },
        ],
      },
    ]);
    expect(markup).toBe('<a1>a<code>b</code></a1><a2><u>c</u></a2>');
    expect(links).toEqual(['https://a.test', 'https://c.test']);
    expect(linkTexts).toEqual(['ab', 'c']);
  });

  it('makes the words safe, breaks lines, and keeps a paragraph from reading as a list item', () => {
    const { markup } = toMarkup([
      { spans: [{ text: 'a < b & c > d\nnext' }] },
      { spans: [{ text: '- not a bullet' }] },
      { spans: [{ text: '12. not numbered' }] },
    ]);
    expect(markup).toBe(
      'a &lt; b &amp; c &gt; d<br>next\n&#45; not a bullet\n&#49;2. not numbered',
    );
    expect(readMarkup(markup)).toEqual([
      { spans: [{ text: 'a < b & c > d\nnext' }] },
      { spans: [{ text: '- not a bullet' }] },
      { spans: [{ text: '12. not numbered' }] },
    ]);
  });
});

describe('readMarkup', () => {
  it('reads tags, prefixes and tokens back', () => {
    expect(
      readMarkup('Our <b>sales</b> rose\n\n- See <a1>the <i>report</i></a1>\n3) Three\n[x] Done'),
    ).toEqual([
      { spans: [{ text: 'Our ' }, { text: 'sales', marks: ['bold'] }, { text: ' rose' }] },
      {
        list: 'bullet',
        spans: [
          { text: 'See ' },
          { text: 'the ', linkId: 1 },
          { text: 'report', marks: ['italic'], linkId: 1 },
        ],
      },
      { list: 'numbered', spans: [{ text: 'Three' }] },
      { list: 'todo', spans: [{ text: 'Done' }] },
    ]);
  });

  it('drops a code fence, reads strong and em, and closes what is left open at the line end', () => {
    expect(readMarkup('```markdown\n<strong>Bold<em> both\nplain</a>\n```')).toEqual([
      {
        spans: [
          { text: 'Bold', marks: ['bold'] },
          { text: ' both', marks: ['bold', 'italic'] },
        ],
      },
      { spans: [{ text: 'plain' }] },
    ]);
  });

  it('keeps an unknown or unmatched tag, a stray ampersand and a long entity as text', () => {
    expect(readMarkup('x <span>y</b> & z &notanentityatall; &#xZZ; &#; <a1 href>')).toEqual([
      { spans: [{ text: 'x <span>y & z &notanentityatall; &#xZZ; &#; <a1 href>' }] },
    ]);
  });

  it('decodes named and numeric entities, and a self-closing break', () => {
    expect(readMarkup('&lt;&gt;&amp;&quot;&apos;&nbsp;&#65;&#x42;<br/>c')).toEqual([
      { spans: [{ text: '<>&"\' AB\nc' }] },
    ]);
    expect(readMarkup('&#0; &#1114112;')).toEqual([{ spans: [{ text: '&#0; &#1114112;' }] }]);
  });

  it('switches links and ignores a closing tag of another link', () => {
    expect(readMarkup('<a1>one<a2>two</a1>still</a2>after')).toEqual([
      {
        spans: [{ text: 'one', linkId: 1 }, { text: 'twostill', linkId: 2 }, { text: 'after' }],
      },
    ]);
  });

  it('answers null for an answer with no words', () => {
    expect(readMarkup('')).toBeNull();
    expect(readMarkup('\n  \n<b> </b>\n')).toBeNull();
  });

  it('reads a long answer in linear time', () => {
    const long = `${'<b>word</b> &amp; '.repeat(4000)}${'<'.repeat(20_000)}${'&'.repeat(20_000)}`;
    const ms = cpuMsOf(() => readMarkup(long));
    expect(ms).toBeLessThan(500);
  });
});

describe('mergeSpans, linkIdsOf and toWireBlocks', () => {
  it('merges spans that look alike and drops empty ones', () => {
    expect(
      mergeSpans([
        { text: 'a', marks: ['bold'] },
        { text: '' },
        { text: 'b', marks: ['bold'] },
        { text: 'c', linkId: 1 },
      ]),
    ).toEqual([
      { text: 'ab', marks: ['bold'] },
      { text: 'c', linkId: 1 },
    ]);
  });

  it('maps tokens to addresses, and a token never sent to no link', () => {
    const read = [
      { list: 'bullet' as const, spans: [{ text: 'a', linkId: 1, marks: ['bold' as const] }] },
      { spans: [{ text: 'b', linkId: 7 }] },
    ];
    expect(linkIdsOf(read)).toEqual(new Set([1, 7]));
    expect(toWireBlocks(read, ['https://a.test'])).toEqual([
      { list: 'bullet', spans: [{ text: 'a', marks: ['bold'], link: 'https://a.test' }] },
      { spans: [{ text: 'b' }] },
    ]);
  });
});
