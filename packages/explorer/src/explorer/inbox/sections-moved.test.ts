// A card notice's words (inbox-reading.md "Status-move notices"): its states by name, never by id; a notice from
// before names says only that the card moved.
import { describe, expect, it } from 'vitest';
import { movedSentence } from './InboxReaderBody';
import { movedReason } from './sections';

describe('a moved card’s words', () => {
  it('names the states', () => {
    expect(movedReason({ fromName: 'Under Review', toName: 'Doing' }).label).toBe(
      'Moved from Under Review',
    );
    expect(movedSentence({ fromName: 'Under Review', toName: 'Doing' })).toBe(
      'Moved from Under Review to Doing.',
    );
    expect(movedSentence({ fromName: null, toName: 'Doing' })).toBe('Moved to Doing.');
    expect(movedSentence({ fromName: 'Under Review' })).toBe('Moved from Under Review.');
  });

  it('falls back to a neutral line without names', () => {
    expect(movedReason({}).label).toBe('Moved');
    expect(movedReason({ fromName: '  ' }).label).toBe('Moved');
    expect(movedSentence({ fromName: null, toName: null })).toBe('This card moved.');
  });
});
