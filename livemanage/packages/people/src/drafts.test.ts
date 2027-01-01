import { describe, expect, it } from 'vitest';
import { readDraft } from './drafts';

const said = (value: unknown) => `Here you are:\n${JSON.stringify(value)}\nAnything else?`;

describe('a draft in a model’s answer', () => {
  it('is null where there is none', () => {
    for (const answer of ['', 'Sorry, no.', '{ not json }', '[1]'])
      expect(readDraft('field', answer)).toBeNull();
    expect(readDraft('field', said({ text: '  ' }))).toBeNull();
    expect(readDraft('prepare', said({ points: 'one' }))).toBeNull();
    expect(readDraft('notes', said({ headline: 'Only this' }))).toBeNull();
    expect(readDraft('review', said({ strengths: 4 }))).toBeNull();
    expect(readDraft('journey', said({ title: 'No phases' }))).toBeNull();
  });

  it('keeps what was asked for and leaves out the rest', () => {
    expect(readDraft('field', said({ text: ' Tidy ', rating: 5 }))).toEqual({ text: 'Tidy' });
    expect(
      readDraft('prepare', said({ points: ['Ask', '', 3, 'b', 'c', 'd', 'seventh'] })),
    ).toEqual({ points: ['Ask', 'b', 'c', 'd'] });
    expect(readDraft('review', said({ strengths: 'Calm', rating: 5 }))).toEqual({
      strengths: 'Calm',
      improve: '',
      goals: '',
      summary: '',
    });
  });

  it('reads notes, and takes a due day only where it is one', () => {
    expect(
      readDraft(
        'notes',
        said({
          headline: 'Good week',
          parts: [{ heading: 'Work', text: 'Shipped' }, { heading: 'Empty' }, 'x'],
          themes: ['Growth', ''],
          actions: [
            { text: 'Book it', due: '2027-01-12', for: 'me' },
            { text: 'Later', due: 'soon' },
            { due: '2027-01-12' },
          ],
        }),
      ),
    ).toEqual({
      headline: 'Good week',
      parts: [{ heading: 'Work', text: 'Shipped' }],
      themes: ['Growth'],
      actions: [
        { text: 'Book it', due: '2027-01-12', mine: true },
        { text: 'Later', due: null, mine: false },
      ],
    });
    expect(readDraft('notes', said({ actions: [{ text: 'Only this' }] }))?.actions).toHaveLength(1);
  });

  it('reads a journey, naming a phase that has no name and dropping an empty one', () => {
    expect(
      readDraft(
        'journey',
        said({
          title: 'New Starter',
          phases: [
            { title: 'Before', steps: [{ title: 'Order a laptop', text: 'Early' }, { text: 'x' }] },
            { steps: [{ title: 'Say hello' }] },
            { title: 'Nothing in it' },
          ],
        }),
      ),
    ).toEqual({
      title: 'New Starter',
      phases: [
        { title: 'Before', steps: [{ title: 'Order a laptop', text: 'Early' }] },
        { title: 'Phase 2', steps: [{ title: 'Say hello', text: '' }] },
      ],
    });
  });
});
