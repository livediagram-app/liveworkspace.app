import { describe, expect, it } from 'vitest';
import type { OnboardingState } from '@liveworkspace/platform-kit/onboarding';
import {
  arrive,
  complete,
  firstNameOf,
  initialsOf,
  inviteDaysLeft,
  isResume,
  joinTeam,
  leave,
  looksLikeEmail,
  nextScreen,
  openingScreen,
  previousScreen,
  primaryLabel,
  skip,
  splitEmails,
  startOver,
  stepIndex,
} from './flow-model';

// The welcome's moves (liveworkspace/docs/specs/003-accounts/onboarding.md "Back, Skip and Continue", "Saved as you
// go", "Invited"): where each goes, what it writes and which events it sends.

const fresh: OnboardingState = { status: 'due', skipped: [], done: [] };

describe('the order of the screens', () => {
  it('runs welcome, the six steps, then the finish', () => {
    const seen = ['welcome' as const];
    let at = nextScreen('welcome', false);
    while (at !== 'finish') {
      seen.push(at as never);
      at = nextScreen(at, false);
    }
    expect(seen).toEqual(['welcome', 'you', 'connect', 'ai', 'tools', 'team', 'start']);
  });

  it('opens a waiting invitation before the steps, then carries on at You', () => {
    expect(nextScreen('welcome', true)).toBe('invited');
    expect(nextScreen('invited', true)).toBe('you');
    expect(stepIndex('invited')).toBe(-1);
  });

  it('has no Back on the first step or off the bar', () => {
    expect(previousScreen('you')).toBeNull();
    expect(previousScreen('welcome')).toBeNull();
    expect(previousScreen('invited')).toBeNull();
    expect(previousScreen('connect')).toBe('you');
    expect(previousScreen('team')).toBe('tools');
    expect(previousScreen('start')).toBe('team');
  });
});

describe('opening and resuming', () => {
  it('opens at the welcome when due, never started, finished or opened again', () => {
    expect(openingScreen(fresh, false)).toBe('welcome');
    expect(openingScreen(null, false)).toBe('welcome');
    expect(openingScreen({ ...fresh, status: 'done' }, true)).toBe('welcome');
    expect(openingScreen({ ...fresh, status: 'later', step: 'ai' }, true)).toBe('welcome');
  });

  it('picks up where it was left', () => {
    expect(openingScreen({ status: 'later', step: 'ai', skipped: [], done: ['you'] }, false)).toBe(
      'ai',
    );
    expect(openingScreen({ status: 'open', skipped: [], done: ['you', 'connect'] }, false)).toBe(
      'ai',
    );
  });

  it('says Welcome back only on a resume', () => {
    expect(isResume({ ...fresh, status: 'later', step: 'ai' }, false)).toBe(true);
    expect(isResume({ ...fresh, status: 'open', step: 'ai' }, false)).toBe(true);
    expect(isResume({ ...fresh, status: 'later' }, true)).toBe(false);
    expect(isResume(fresh, false)).toBe(false);
    expect(isResume(null, false)).toBe(false);
  });

  it('Start over forgets what was done', () => {
    expect(startOver()).toEqual({ status: 'open', skipped: [], done: [] });
  });
});

describe('the moves', () => {
  it('arriving on a step writes where the person is, and counts as reached', () => {
    expect(arrive(fresh, 'team')).toEqual({
      state: { status: 'open', step: 'team', skipped: [], done: [] },
      events: [['Reached', 'Team']],
    });
    expect(arrive(fresh, 'welcome')).toEqual({ state: fresh, events: [['Reached', 'Welcome']] });
    expect(arrive(fresh, 'invited').events).toEqual([['Reached', 'Team']]);
  });

  it('the finish writes done', () => {
    expect(arrive({ ...fresh, status: 'open' }, 'finish')).toEqual({
      state: { ...fresh, status: 'done' },
      events: [],
    });
  });

  it('Continue completes the step; Skip skips it', () => {
    const done = complete(fresh, 'ai');
    expect(done.state.done).toEqual(['ai']);
    expect(done.events).toEqual([['Completed', 'Ai']]);
    const skipped = skip(done.state, 'ai');
    expect(skipped.state).toMatchObject({ skipped: ['ai'], done: [] });
    expect(skipped.events).toEqual([['Skipped', 'Ai']]);
    expect(complete(fresh, 'welcome').events).toEqual([['Completed', 'Welcome']]);
    expect(skip(fresh, 'welcome')).toEqual({ state: fresh, events: [] });
  });

  it('Finish later leaves it for later where it is, so Home shows the card', () => {
    expect(leave({ ...fresh, status: 'open', step: 'ai' }, 'tools')).toEqual({
      state: { status: 'later', step: 'tools', skipped: [], done: [] },
      events: [['Left', 'Tools']],
    });
    expect(leave(fresh, 'welcome')).toEqual({
      state: { status: 'later', skipped: [], done: [] },
      events: [['Left', 'Welcome']],
    });
  });

  it('joining an invited team completes Team, and the welcome carries on', () => {
    expect(joinTeam({ status: 'open', step: 'you', skipped: [], done: [] })).toEqual({
      state: { status: 'open', step: 'you', skipped: [], done: ['team'] },
      events: [['Completed', 'Team']],
    });
  });

  it('names the main action', () => {
    const at = { toolsConnected: false, startLabel: 'Flowchart' };
    expect(primaryLabel('you', at)).toBe('Continue');
    expect(primaryLabel('tools', at)).toBe('No Thanks');
    expect(primaryLabel('tools', { ...at, toolsConnected: true })).toBe('Continue');
    expect(primaryLabel('start', at)).toBe('Open Flowchart');
  });
});

describe('words and addresses', () => {
  it('makes initials and first names', () => {
    expect(initialsOf('Sam Rivera')).toBe('SR');
    expect(initialsOf('  ada  ')).toBe('AD');
    expect(initialsOf('Mary Ann Lee')).toBe('ML');
    expect(initialsOf('')).toBe('?');
    // Whole emoji, never half of a pair.
    expect(initialsOf('🚀 Lee')).toBe('🚀L');
    expect(initialsOf('🚀')).toBe('🚀');
    expect(initialsOf('Sam 🎨')).toBe('S🎨');
    expect(firstNameOf(' Sam Rivera ')).toBe('Sam');
  });

  it('splits typed addresses, each once, up to 20', () => {
    expect(splitEmails('a@x.io, b@x.io;c@x.io  A@x.io\nd@x.io')).toEqual([
      'a@x.io',
      'b@x.io',
      'c@x.io',
      'd@x.io',
    ]);
    expect(splitEmails('')).toEqual([]);
    const many = Array.from({ length: 30 }, (_, i) => `p${i}@x.io`).join(' ');
    expect(splitEmails(many)).toHaveLength(20);
  });

  it('checks an address looks like one', () => {
    expect(looksLikeEmail('maya@example.com')).toBe(true);
    for (const bad of ['maya', '@x.io', 'a@b', 'a@@b.io', 'a@b.', 'a@.io'])
      expect(looksLikeEmail(bad)).toBe(false);
  });

  it('counts the days an invitation has left, never under one', () => {
    const day = 86_400_000;
    expect(inviteDaysLeft(0, 2 * day)).toBe(26);
    expect(inviteDaysLeft(0, 27.5 * day)).toBe(1);
    expect(inviteDaysLeft(0, 40 * day)).toBe(1);
    expect(inviteDaysLeft(undefined, 0)).toBeNull();
  });
});

describe('the finish’s skipped line', () => {
  it('names one, two or several skipped steps in step order, and nothing when none was skipped', async () => {
    const { skippedLine } = await import('./flow-model');
    expect(skippedLine([])).toBeNull();
    expect(skippedLine(['team'])).toBe(
      'You skipped Team. Pick it up any time from Finish setting up on Home.',
    );
    expect(skippedLine(['start', 'team'])).toBe(
      'You skipped Team and Start. Pick them up any time from Finish setting up on Home.',
    );
    expect(skippedLine(['start', 'connect', 'team'])).toBe(
      'You skipped Connect, Team and Start. Pick them up any time from Finish setting up on Home.',
    );
    expect(skippedLine(['you', 'tools', 'start'])).toBe(
      'You skipped your profile, Assistant and CLI, and Start. Pick them up any time from Finish setting up on Home.',
    );
  });
});
