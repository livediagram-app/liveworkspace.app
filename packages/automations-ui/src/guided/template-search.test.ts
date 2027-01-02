import { describe, expect, it } from 'vitest';
import { dropAnswers, keepAnswers, keptAnswers } from './kept-answers';
import { askedWords, cannotYet, findTemplates, searchable, wordsOf } from './template-search';

// The suggesting gallery's search (liveworkspace/docs/specs/018-automations/automations.md "A gallery that suggests").
const LIST = [
  searchable('shut', [
    'Closed for the Holidays',
    'A notice goes up.',
    'Dates',
    'christmas',
    'shut',
  ]),
  searchable('mail', ['Email Me Each Enquiry', 'What they wrote, in your inbox.', 'order']),
  searchable('friday', ['Publish Every Friday', 'Your week’s changes go live.']),
];
const found = (q: string) => findTemplates(LIST, q);

describe('finding a template', () => {
  it('reads words alone, whatever stands between them', () => {
    expect(wordsOf('Tell Me When It’s Live, (at 5pm)!')).toEqual([
      'tell',
      'me',
      'when',
      'its',
      'live',
      'at',
      '5pm',
    ]);
    expect(wordsOf(' … ')).toEqual([]);
  });

  it('goes by the start of every word that says something', () => {
    expect(found('clos')).toEqual(['shut']);
    expect(found('CHRISTMAS')).toEqual(['shut']);
    expect(found('email me when someone orders')).toEqual([]);
    expect(found('email me my order')).toEqual(['mail']);
    expect(found('publish friday')).toEqual(['friday']);
    expect(found('nothing')).toEqual([]);
    expect(found('')).toHaveLength(3);
  });

  it('looks for a filler word when that is all there is', () => {
    expect(askedWords('the')).toEqual(['the']);
    expect(found('the')).toEqual(['shut', 'mail']);
  });

  it('takes what is typed as words, never as a pattern', () => {
    expect(found('.*')).toHaveLength(3);
    expect(found('c.*z')).toEqual([]);
    expect(found('(((((')).toHaveLength(3);
  });

  it('knows a word for what can’t be done yet, and no other', () => {
    const cannot = { instagram: 'Not to Instagram yet.' };
    expect(cannotYet('post to Instagram', cannot)).toBe('Not to Instagram yet.');
    expect(cannotYet('constructor', cannot)).toBeNull();
    expect(cannotYet('', cannot)).toBeNull();
  });
});

describe('answers kept while something is set up', () => {
  const body = (name: string) => ({ name }) as never;
  it('are the item’s and the template’s, the last few alone, until they are used', () => {
    keepAnswers('s1', 'a', body('one'));
    keepAnswers('s1', 'a', body('two'));
    expect(keptAnswers('s1', 'a')).toEqual({ name: 'two' });
    expect(keptAnswers('s2', 'a')).toBeUndefined();
    dropAnswers('s1', 'a');
    expect(keptAnswers('s1', 'a')).toBeUndefined();
    for (let i = 0; i < 11; i += 1) keepAnswers('s1', `t${i}`, body(`${i}`));
    expect(keptAnswers('s1', 't0')).toBeUndefined();
    expect(keptAnswers('s1', 't10')).toEqual({ name: '10' });
  });
});
