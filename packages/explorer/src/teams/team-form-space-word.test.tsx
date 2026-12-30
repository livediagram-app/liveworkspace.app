// @vitest-environment jsdom
// subscription.md "The pricing page": New Team, opened from Choose a Space, says space throughout.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { OrganisationMatch } from './rules';
import { OrganisationNameHint } from './TeamFormDialog';

afterEach(cleanup);

describe('the organisation hint in the word the dialog was opened with', () => {
  it('says space, and leaves the organisation’s own name alone', () => {
    const match = {
      state: 'runs',
      organisation: { id: 'o1', name: 'Dream team' },
    } as unknown as OrganisationMatch;
    render(<OrganisationNameHint id="h" match={match} word="space" />);
    const words = document.getElementById('h')!.textContent;
    expect(words).toContain('Dream team');
    expect(words.replace('Dream team', '')).not.toContain('team');
    expect(screen.queryByText(/undefined/)).toBeNull();
  });
});
