// The Automations sentences where a tier's limit shows, in every app (liveworkspace/docs/specs/018-automations/
// automations.md "Runs, limits and loops"; 019-subscription "What people see"): every sentence is worded for who is
// reading and in the item's own word. The owner hears the tier and the tier above, a team's member the tier, a
// collaborator neither; the numbers are the ones handed in (the api's), and only the tier above's come from the
// contract. The item's own fixed bounds offer no upgrade.
import { describe, expect, it } from 'vitest';
import { PLAIN_VOICE, type TierVoice } from '@liveworkspace/subscription-ui/item-tier';
import {
  addRuleOffWords,
  duplicateOffWords,
  MESSAGE_RUN_COST,
  ruleOnOffWords,
  rulesFullWords,
  runsNearWords,
  runsSpentToast,
  runsUsedWords,
} from './tier-words';

const OWNER: TierVoice = { tier: 'Free', offer: { tier: 'pro', name: 'Pro' }, whose: 'yours' };
const ADMIN: TierVoice = {
  tier: 'Free',
  offer: { tier: 'pro', name: 'Pro' },
  whose: 'team',
};
const MEMBER: TierVoice = { tier: 'Free', offer: null, whose: 'team' };

// 22 November, in the month that turns on 1 December.
const NOW = Date.UTC(2026, 10, 22, 12);

describe('runs a month', () => {
  it('says a used month and when it turns, offering the tier above only to someone who may move to it', () => {
    expect(runsUsedWords(OWNER, NOW, 'en-GB')).toEqual({
      sentence: 'This month’s automation runs are used. Rules run again on 1 December.',
      offer: 'Pro has 2,000 a member a month.',
    });
    expect(runsUsedWords(ADMIN, NOW, 'en-GB').offer).toBe('Pro has 2,000 a member a month.');
    expect(runsUsedWords(MEMBER, NOW).offer).toBe('');
    expect(runsUsedWords(PLAIN_VOICE, NOW).offer).toBe('');
  });

  it('counts what is left as the month runs low', () => {
    expect(runsNearWords(45, OWNER)).toEqual({
      sentence: '45 automation runs left this month.',
      offer: 'Pro gives you 2,000 a member a month.',
    });
    expect(runsNearWords(1, PLAIN_VOICE)).toEqual({
      sentence: '1 automation run left this month.',
      offer: '',
    });
  });

  it('says a refused Run Rule: the owner’s month, else the item’s fixed day', () => {
    expect(runsSpentToast('automation_runs_used', 'plan', NOW, 'en-GB')).toBe(
      'This month’s automation runs are used. Rules run again on 1 December.',
    );
    expect(runsSpentToast('automation_budget_spent', 'Space', NOW)).toBe(
      'This Space has used today’s 1,000 runs. Rules run again tomorrow.',
    );
  });

  it('says what a message costs', () => {
    expect(MESSAGE_RUN_COST).toBe('Each message this step sends counts as one automation run.');
  });
});

describe('the item’s own 50', () => {
  it('names no tier and offers nothing, in every app’s word', () => {
    expect(rulesFullWords(50, 50, 'plan')).toBe(
      'This plan has 50 rules, the most a plan can hold. Delete one to add another.',
    );
    expect(rulesFullWords(1, 1, 'document')).toBe(
      'This document has 1 rule, the most a document can hold. Delete one to add another.',
    );
    expect(rulesFullWords(52, 50, 'document')).toBe(
      'This document has 52 rules, more than the 50 a document can hold. It can add another once it has fewer than 50.',
    );
  });

  it('says why New Rule, Duplicate and a switch are off', () => {
    expect(addRuleOffWords(50, 'plan')).toBe(
      'This plan holds all 50 of its rules. Delete one to add another.',
    );
    expect(duplicateOffWords(50, 'plan')).toBe(
      'This plan holds all 50 of its rules. Delete one to duplicate this.',
    );
    expect(ruleOnOffWords(52, 50, 'plan')).toBe(
      'This plan has 52 rules, more than the 50 allowed. Delete 2 to switch this one on.',
    );
  });
});
