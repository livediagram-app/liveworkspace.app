import { describe, expect, it } from 'vitest';
import { ALL_SETTING_KEYS, RESET_KEEPS, resetSettingsBlob } from '@liveworkspace/settings';
import {
  completeStep,
  isOnboardingDue,
  ONBOARDING_KEY,
  ONBOARDING_SEED,
  ONBOARDING_STEPS,
  onboardingValue,
  readOnboarding,
  resumeStep,
  showsSetupCard,
  skipStep,
  stepsLeft,
} from './onboarding';

describe('the onboarding setting', () => {
  it('is shared by every app, and a reset drops it, so it never comes back', () => {
    expect(ALL_SETTING_KEYS).toContain(ONBOARDING_KEY);
    expect(RESET_KEEPS).not.toContain(ONBOARDING_KEY);
    expect(resetSettingsBlob({ [ONBOARDING_KEY]: ONBOARDING_SEED })).toEqual({});
  });

  it('reads the seed as due, and nothing else as due', () => {
    const seed = readOnboarding(ONBOARDING_SEED);
    expect(seed).toEqual({ status: 'due', skipped: [], done: [] });
    expect(isOnboardingDue(seed)).toBe(true);
    for (const status of ['open', 'later', 'done'])
      expect(isOnboardingDue(readOnboarding({ status }))).toBe(false);
  });

  it('reads a missing or broken value as not due, with no card', () => {
    for (const value of [undefined, null, 'due', 3, [], {}, { status: 'soon' }, { status: 4 }]) {
      const state = readOnboarding(value);
      expect(state).toBeNull();
      expect(isOnboardingDue(state)).toBe(false);
      expect(showsSetupCard(state)).toBe(false);
    }
  });

  it('keeps only known steps, once each, in order, whatever is stored', () => {
    const state = readOnboarding({
      status: 'later',
      step: 'nope',
      skipped: ['ai', 'ai', 'bogus', 7, 'you'],
      done: 'team',
    });
    expect(state).toEqual({ status: 'later', skipped: ['you', 'ai'], done: [] });
    expect(readOnboarding({ status: 'open', step: 'tools' })?.step).toBe('tools');
  });

  it('shows Home’s card until it is done', () => {
    expect(showsSetupCard(readOnboarding({ status: 'due' }))).toBe(true);
    expect(showsSetupCard(readOnboarding({ status: 'open' }))).toBe(true);
    expect(showsSetupCard(readOnboarding({ status: 'later' }))).toBe(true);
    expect(showsSetupCard(readOnboarding({ status: 'done' }))).toBe(false);
  });

  it('moves a step between skipped and done, and counts what is left', () => {
    let state = readOnboarding(ONBOARDING_SEED)!;
    state = skipStep(state, 'connect');
    state = completeStep(state, 'you');
    expect(state.skipped).toEqual(['connect']);
    expect(stepsLeft(state)).toEqual(['connect', 'ai', 'tools', 'team', 'pro', 'start']);
    state = completeStep(state, 'connect');
    expect(state.skipped).toEqual([]);
    expect(state.done).toEqual(['you', 'connect']);
    state = skipStep(state, 'you');
    expect(state.done).toEqual(['connect']);
    expect(stepsLeft(null)).toEqual([...ONBOARDING_STEPS]);
  });

  it('picks up where it was left, else at the first step not done', () => {
    expect(resumeStep(null)).toBe('you');
    expect(resumeStep({ status: 'later', step: 'ai', skipped: [], done: [] })).toBe('ai');
    expect(resumeStep({ status: 'later', skipped: [], done: ['you', 'connect'] })).toBe('ai');
    expect(resumeStep({ status: 'later', skipped: [], done: [...ONBOARDING_STEPS] })).toBe('you');
  });

  it('writes plain JSON that reads back the same', () => {
    const state = completeStep({ status: 'open', step: 'team', skipped: [], done: [] }, 'you');
    const value = onboardingValue(state);
    expect(JSON.parse(JSON.stringify(value))).toEqual(value);
    expect(readOnboarding(value)).toEqual(state);
    expect(onboardingValue({ status: 'done', skipped: [], done: [] })).not.toHaveProperty('step');
  });
});
