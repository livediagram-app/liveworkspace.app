import { describe, expect, it } from 'vitest';
import { FIRST_FOR, FIRST_FOR_ANY, SITE_TEMPLATES, suggestedFor } from './index';

// docs/specs/013-workspace/automations.md "Which come first".
const ids = new Set(SITE_TEMPLATES.map((t) => t.id));
const none = new Set<string>();

describe('which templates come first', () => {
  it('are three that exist, for each of the ten kinds of site and for none', () => {
    expect(Object.keys(FIRST_FOR)).toHaveLength(10);
    for (const three of [...Object.values(FIRST_FOR), FIRST_FOR_ANY]) {
      expect(new Set(three).size).toBe(3);
      for (const id of three) expect(ids.has(id), id).toBe(true);
    }
  });

  it('go by the kind of site, and by none for one not known', () => {
    expect(suggestedFor('food-drink', { on: none, form: true })).toEqual([
      'holidays',
      'enquiry-email',
      'update-from-plan',
    ]);
    for (const kind of [null, 'gone'])
      expect(suggestedFor(kind, { on: none, form: true })).toEqual([...FIRST_FOR_ANY]);
  });

  it('pass by one that is on for the next in its group, never for another of the three', () => {
    const on = new Set(['enquiry-email']);
    expect(suggestedFor('local-services', { on, form: true })).toEqual([
      'enquiry-slack',
      'enquiry-card',
      'enquiry-follow',
    ]);
  });

  it('pass by Email Me Each Enquiry with no form, and one that may not be shown', () => {
    expect(suggestedFor('personal', { on: none, form: false })[0]).toBe('enquiry-card');
    const offered = (id: string) => id !== 'share-news';
    expect(suggestedFor('events', { on: none, form: true, offered })).toEqual([
      'event-finished',
      'enquiry-email',
      'republish-content',
    ]);
  });

  it('run on into other groups, and out', () => {
    const on = new Set(SITE_TEMPLATES.filter((t) => t.category === 'dates').map((t) => t.id));
    expect(suggestedFor('events', { on, form: true })[0]).toBe('publish-friday');
    expect(suggestedFor('events', { on: ids, form: true })).toEqual([]);
  });
});
