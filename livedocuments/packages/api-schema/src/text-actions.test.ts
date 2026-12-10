import { describe, expect, it } from 'vitest';
import {
  aiTextLength,
  aiTextPlain,
  readTextActionRequest,
  TEXT_ACTION_MAX_BLOCKS,
  TEXT_ACTION_MAX_CHARS,
  TEXT_ACTION_MAX_SPANS,
  TEXT_ACTION_PROMPT_MAX,
} from './text-actions';

const base = {
  documentId: 'doc1',
  tabId: 'tab1',
  action: 'rewrite',
  blocks: [{ spans: [{ text: 'Hello ' }, { text: 'world', marks: ['bold'] }] }],
};

describe('readTextActionRequest', () => {
  it('takes a valid request and keeps only what the contract has', () => {
    expect(readTextActionRequest({ ...base, extra: 1, teamId: 'team1', ai: 'built-in' })).toEqual({
      ...base,
      teamId: 'team1',
      ai: 'built-in',
    });
  });

  it('reads marks once each, links and lists', () => {
    const read = readTextActionRequest({
      ...base,
      blocks: [
        {
          list: 'bullet',
          spans: [{ text: 'a', marks: ['bold', 'bold', 'italic'], link: 'https://x.test' }],
        },
        { spans: [{ text: 'b', marks: [] }] },
      ],
    });
    expect(read?.blocks).toEqual([
      { list: 'bullet', spans: [{ text: 'a', marks: ['bold', 'italic'], link: 'https://x.test' }] },
      { spans: [{ text: 'b' }] },
    ]);
  });

  it.each([
    ['not an object', null],
    ['no document', { ...base, documentId: '' }],
    ['a long id', { ...base, tabId: 'x'.repeat(201) }],
    ['an unknown action', { ...base, action: 'summarise' }],
    ['no blocks', { ...base, blocks: [] }],
    ['blocks not a list', { ...base, blocks: 'hi' }],
    ['a block without spans', { ...base, blocks: [{}] }],
    ['a span without text', { ...base, blocks: [{ spans: [{}] }] }],
    ['marks not a list', { ...base, blocks: [{ spans: [{ text: 'a', marks: 'bold' }] }] }],
    ['an unknown mark', { ...base, blocks: [{ spans: [{ text: 'a', marks: ['colour'] }] }] }],
    ['an unsafe link', { ...base, blocks: [{ spans: [{ text: 'a', link: 'javascript:x' }] }] }],
    ['a link not a string', { ...base, blocks: [{ spans: [{ text: 'a', link: 3 }] }] }],
    ['an unknown list', { ...base, blocks: [{ list: 'stars', spans: [{ text: 'a' }] }] }],
    ['only spaces', { ...base, blocks: [{ spans: [{ text: '   ' }] }] }],
    [
      'too long',
      { ...base, blocks: [{ spans: [{ text: 'a'.repeat(TEXT_ACTION_MAX_CHARS + 1) }] }] },
    ],
    [
      'too many blocks',
      {
        ...base,
        blocks: Array.from({ length: TEXT_ACTION_MAX_BLOCKS + 1 }, () => ({ spans: [] })),
      },
    ],
    [
      'too many spans',
      {
        ...base,
        blocks: [
          { spans: Array.from({ length: TEXT_ACTION_MAX_SPANS + 1 }, () => ({ text: '' })) },
        ],
      },
    ],
    ['a tone without the tone action', { ...base, tone: 'formal' }],
    ['the tone action without a tone', { ...base, action: 'tone' }],
    ['an unknown tone', { ...base, action: 'tone', tone: 'sarcastic' }],
    ['a language without translate', { ...base, language: 'fr' }],
    ['translate without a language', { ...base, action: 'translate' }],
    ['an unknown language', { ...base, action: 'translate', language: 'xx' }],
    ['a prompt without the prompt action', { ...base, prompt: 'hi' }],
    ['the prompt action without words', { ...base, action: 'prompt', prompt: '  ' }],
    [
      'a prompt too long',
      { ...base, action: 'prompt', prompt: 'a'.repeat(TEXT_ACTION_PROMPT_MAX + 1) },
    ],
    ['a budget that is not whole', { ...base, maxChars: 1.5 }],
    ['a budget of nothing', { ...base, maxChars: 0 }],
    ['a budget past the cap', { ...base, maxChars: TEXT_ACTION_MAX_CHARS + 1 }],
    ['a budget not a number', { ...base, maxChars: '40' }],
  ])('refuses %s', (_name, body) => {
    expect(readTextActionRequest(body)).toBeNull();
  });

  it('takes each action with its choice', () => {
    expect(readTextActionRequest({ ...base, action: 'tone', tone: 'bold' })?.tone).toBe('bold');
    expect(readTextActionRequest({ ...base, action: 'translate', language: 'ja' })?.language).toBe(
      'ja',
    );
    expect(
      readTextActionRequest({ ...base, action: 'prompt', prompt: ' Make it rhyme ' })?.prompt,
    ).toBe('Make it rhyme');
    expect(readTextActionRequest({ ...base, action: 'shorten', maxChars: 40 })?.maxChars).toBe(40);
  });
});

describe('aiTextLength and aiTextPlain', () => {
  it('count a newline between blocks', () => {
    const blocks = [{ spans: [{ text: 'ab' }, { text: 'c' }] }, { spans: [{ text: 'de' }] }];
    expect(aiTextLength(blocks)).toBe(6);
    expect(aiTextPlain(blocks)).toBe('abc\nde');
    expect(aiTextLength([])).toBe(0);
  });
});
