import { describe, expect, it } from 'vitest';
import { chatEmptyLine } from './WorkConversation';

// Work and Conversation's empty chat points below only when the comment box is there (plan-board.md "The card layouts").
describe('the empty chat line', () => {
  it('says what fits the card', () => {
    expect(chatEmptyLine({ practice: true, hasComposer: false, commentsField: null })).toBe(
      'Comments are kept on real cards. This one is practice.',
    );
    expect(chatEmptyLine({ practice: false, hasComposer: true, commentsField: 'comments' })).toBe(
      'No conversation yet. Say something below.',
    );
    expect(chatEmptyLine({ practice: false, hasComposer: false, commentsField: 'comments' })).toBe(
      'No conversation yet.',
    );
    expect(chatEmptyLine({ practice: false, hasComposer: false, commentsField: null })).toBe(
      'Moves and pull request events show here.',
    );
  });
});
