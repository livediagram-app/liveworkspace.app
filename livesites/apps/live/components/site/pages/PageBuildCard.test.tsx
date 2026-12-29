// @vitest-environment jsdom
// Build with AI's card on the canvas (docs/specs/030-site/site-ai.md "Build with AI's page"): building, a calm
// skeleton with Cancel; failed, the api's words with Try Again and Dismiss.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({ retry: vi.fn(), stop: vi.fn() }));
vi.mock('./page-build', () => ({ retryPageBuild: calls.retry, stopPageBuild: calls.stop }));
const { PageBuildCard } = await import('./PageBuildCard');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('PageBuildCard', () => {
  it('says what it is building, draws its skeleton and stops on Cancel', () => {
    render(<PageBuildCard build={{ pageId: 'p1', title: 'About', status: 'building' }} />);
    expect(screen.getByRole('heading', { name: 'Building About from your site…' })).toBeTruthy();
    expect(document.querySelectorAll('[data-page-build-bar]').length).toBeGreaterThan(2);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(calls.stop).toHaveBeenCalledWith('p1');
  });

  it("says why it failed in the api's words, with Try Again and Dismiss", () => {
    render(
      <PageBuildCard
        build={{ pageId: 'p1', title: 'About', status: 'failed', message: 'Used for today.' }}
      />,
    );
    expect(screen.getByText('Used for today.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(calls.retry).toHaveBeenCalledWith('p1');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(calls.stop).toHaveBeenCalledWith('p1');
  });
});
