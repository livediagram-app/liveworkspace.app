import { describe, expect, it } from 'vitest';
import { patchForm, type FormDefinition } from '@liveplanner/forms';
import { FORM_PRESET_IDS, formPresets } from './form-presets';

// docs/specs/026-plan/configure.md "Form presets": settings only, a message set only while the form has none.

const form = (over: Partial<FormDefinition> = {}) =>
  ({ v: 1, sections: [], ...over }) as FormDefinition;
const NOW = new Date(2026, 11, 19, 9, 30).getTime();

describe('formPresets', () => {
  it('offers the six in their fixed order', () => {
    expect(formPresets(form(), NOW).map((p) => p.id)).toEqual([...FORM_PRESET_IDS]);
  });

  it('never touches the questions or where responses go', () => {
    for (const p of formPresets(form(), NOW)) {
      expect(Object.keys(p.patch)).not.toContain('sections');
      expect(Object.keys(p.patch)).not.toContain('destination');
      expect(Object.keys(p.patch)).not.toContain('sheet');
    }
  });

  it('sets a closing time at 17:00 so many days on, and a limit where it has one', () => {
    const [, , signUp, rsvp, poll] = formPresets(form(), NOW);
    expect(signUp!.patch).toMatchObject({ limit: 50, closesAt: undefined, width: undefined });
    expect(new Date(rsvp!.patch.closesAt!)).toEqual(new Date(2027, 0, 2, 17, 0));
    expect(new Date(poll!.patch.closesAt!)).toEqual(new Date(2026, 11, 26, 17, 0));
  });

  it("keeps a message someone wrote, and fills in one they didn't", () => {
    const own = formPresets(form({ confirmation: 'Mine', closedMessage: 'Shut' }), NOW);
    for (const p of own) {
      expect('confirmation' in p.patch).toBe(false);
      expect('closedMessage' in p.patch).toBe(false);
    }
    const fresh = formPresets(form(), NOW).find((p) => p.id === 'sign-up')!;
    expect(fresh.patch.confirmation).toBe('You are signed up. See you there.');
    expect(fresh.patch.closedMessage).toBe('Sorry, every place has gone.');
    const survey = formPresets(form(), NOW).find((p) => p.id === 'survey')!;
    expect(survey.patch.closedMessage).toBeUndefined();
  });

  it("replaces another preset's messages, so the preset picked next is the one marked", () => {
    const pick = (f: FormDefinition, id: string) =>
      patchForm(f, formPresets(f, NOW).find((p) => p.id === id)!.patch);
    const signUp = pick(form(), 'sign-up');
    const poll = pick(signUp, 'poll');
    expect(poll.confirmation).toBe('Thanks for voting.');
    expect(poll.closedMessage).toBe('This poll has closed.');
    expect(
      formPresets(poll, NOW)
        .filter((p) => p.active)
        .map((p) => p.id),
    ).toEqual(['poll']);
    // A preset with no closed message clears the one the last preset set.
    const survey = pick(poll, 'survey');
    expect(survey).not.toHaveProperty('closedMessage');
    expect(survey.confirmation).toBe('Thanks for taking part. Your answers are in.');
    // Someone's own words stay, whatever is picked.
    const own = pick(form({ confirmation: 'Mine', closedMessage: 'Shut' }), 'poll');
    expect([own.confirmation, own.closedMessage]).toEqual(['Mine', 'Shut']);
  });

  it('marks the one the form is set up as now', () => {
    const active = (f: FormDefinition) =>
      formPresets(f, NOW)
        .filter((p) => p.active)
        .map((p) => p.id);
    expect(active(form())).toEqual([]);
    expect(
      active(
        form({ width: 'wide', confirmation: 'Thanks, your request is in. We will be in touch.' }),
      ),
    ).toEqual(['request']);
    expect(active(form({ closesAt: NOW, confirmation: 'Thanks for voting.' }))).toEqual(['poll']);
    expect(active(form({ limit: 50, confirmation: 'You are signed up. See you there.' }))).toEqual([
      'sign-up',
    ]);
  });
});
