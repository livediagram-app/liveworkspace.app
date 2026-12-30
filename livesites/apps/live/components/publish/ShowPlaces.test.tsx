// @vitest-environment jsdom
// A failed publish's Show Me (docs/specs/040-publishing/publishing.md "The Publish panel" 1): one beside a problem, and
// one for each page when a problem is on several.
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PublishProblem } from '@livesites/api-schema/publish';
import { ShowPlaces } from './PublishProgress';

afterEach(cleanup);

it('opens the section on each page a shared problem is on', () => {
  const went: (string | null)[] = [];
  const showMe = vi.fn((p: PublishProblem) => () => void went.push(`${p.route} ${p.nodeId}`));
  const problem: PublishProblem = {
    code: 'connected_unreadable',
    route: null,
    nodeId: 'a',
    places: [
      { route: '/', nodeId: 'a' },
      { route: '/team', nodeId: 'c' },
    ],
    message: '',
    blocking: true,
  };
  const { rerender } = render(<ShowPlaces problem={problem} showMe={showMe} />);
  fireEvent.click(screen.getByRole('button', { name: 'Show Me on Home' }));
  fireEvent.click(screen.getByRole('button', { name: 'Show Me on /team' }));
  expect(went).toEqual(['/ a', '/team c']);
  const { places: _, ...one } = problem;
  rerender(<ShowPlaces problem={{ ...one, route: '/' }} showMe={showMe} />);
  expect(screen.getByRole('button', { name: 'Show Me' })).toBeTruthy();
});
