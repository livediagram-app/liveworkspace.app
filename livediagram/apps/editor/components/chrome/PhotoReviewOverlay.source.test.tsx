// @vitest-environment jsdom

// A key that failed is said once on the review (docs/specs/021-event-storming/event-storming.md "The review says each
// thing once"): by the source line while it is up, and by the pill when it is not.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const source = vi.hoisted(() => ({ onKind: null as ((kind: string) => void) | null }));
vi.mock('@liveworkspace/workbench/components/ai/WorkbenchAiSource', () => ({
  WorkbenchAiSource: ({ onKind }: { onKind: (kind: string) => void }) => {
    source.onKind = onKind;
    return <p>source line</p>;
  },
}));

import type { PhotoReview } from '@/hooks/canvas/usePhotoDraft';
import { PhotoReviewOverlay } from './PhotoReviewOverlay';

afterEach(cleanup);

const review: PhotoReview = {
  photoUrl: 'blob:wall',
  photoName: 'wall.jpg',
  detection: {
    stickies: [],
    crops: [],
    imageSize: { width: 100, height: 100 },
    photoUrl: 'blob:wall',
    imageData: new Uint8ClampedArray(4),
    dropped: 0,
    detector: { path: 'classical', reason: 'no-worker' },
  },
  textById: new Map(),
  readError: 'ai_key_failed',
  keyFailure: { source: 'account', provider: 'openai', kind: 'no-pictures' },
};
const noop = () => {};

describe('a key that failed', () => {
  it('is shown by the pill until the source line shows it, and only spoken there after', () => {
    render(<PhotoReviewOverlay review={review} reading={false} onConfirm={noop} onCancel={noop} />);
    const words = () => screen.getByText(/The chosen model cannot read pictures/).className;
    expect(words()).not.toContain('sr-only');
    act(() => source.onKind!('failed'));
    expect(words()).toContain('sr-only');
    // A line that could not be read says nothing, so the pill does again.
    act(() => source.onKind!('loading'));
    expect(words()).not.toContain('sr-only');
  });
});
