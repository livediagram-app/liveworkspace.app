// @vitest-environment jsdom
// The Publish panel's history (docs/specs/040-publishing/publishing.md "The Publish panel" 8): the last three
// publishes, and always the live one.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { BuildSummary } from '@livesites/api-schema/publish';
import { PublishHistory } from './PublishHistory';

afterEach(cleanup);

const build = (id: string, over: Partial<BuildSummary> = {}): BuildSummary => ({
  id,
  at: Date.now() - 7_200_000,
  by: 'Thomas',
  kind: 'publish',
  ofBuild: null,
  pages: 7,
  bytes: 54_000,
  kept: true,
  speed: [],
  ...over,
});

const show = (ids: string[], liveBuildId: string | null) =>
  render(
    <PublishHistory
      history={ids.map((id) => build(id))}
      liveBuildId={liveBuildId}
      canPublish
      locked={false}
    />,
  );
const rows = () => screen.getAllByRole('listitem').length;

describe('the first rows of the history', () => {
  it('are the last three when the live build is one of them', () => {
    show(['b5', 'b4', 'b3', 'b2', 'b1'], 'b5');
    expect(rows()).toBe(3);
    expect(screen.getAllByText('Live')).toHaveLength(1);
  });

  it('add the live build when a roll back made it an older one', () => {
    show(['b5', 'b4', 'b3', 'b2', 'b1'], 'b1');
    expect(rows()).toBe(4);
    expect(screen.getAllByRole('listitem')[3]!.textContent).toContain('Live');
    fireEvent.click(screen.getByRole('button', { name: 'Show All 5' }));
    expect(rows()).toBe(5);
    expect(screen.getAllByText('Live')).toHaveLength(1);
  });

  it('offer no Show All when that is every publish', () => {
    show(['b4', 'b3', 'b2', 'b1'], 'b1');
    expect(rows()).toBe(4);
    expect(screen.queryByRole('button', { name: /^Show All/ })).toBeNull();
  });

  it('are the last three when nothing is live', () => {
    show(['b4', 'b3', 'b2', 'b1'], null);
    expect(rows()).toBe(3);
    expect(screen.queryByText('Live')).toBeNull();
  });
});
