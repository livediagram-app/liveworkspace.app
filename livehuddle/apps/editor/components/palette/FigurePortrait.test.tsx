// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  forgetPortrait,
  PORTRAIT_FAILED,
  portraitKey,
  putPortrait,
  resetPortraits,
  type PortraitRequest,
} from '@/lib/real-3d/figure-portrait';
import { FigurePortrait } from './FigurePortrait';

const { requestPortrait } = vi.hoisted(() => ({ requestPortrait: vi.fn() }));
vi.mock('@/components/canvas/real-3d/figure-portraits', () => ({ requestPortrait }));

afterEach(() => {
  cleanup();
  resetPortraits();
});

// docs/specs/008-canvas/3d-engine.md "Palette portraits": the sprite only until a picture can be drawn.
it('asks again for a picture that failed once its failure is forgotten', async () => {
  const req: PortraitRequest = {
    look: { gender: 'male', clothing: 'tee', hair: 'short', hairColour: 'brown', shirt: '#0ea5e9' },
    crop: 'full',
    move: null,
    status: null,
    width: 40,
    height: 60,
  };
  const { queryByText } = render(<FigurePortrait {...req} fallback={<i>Sprite</i>} />);
  await waitFor(() => expect(requestPortrait).toHaveBeenCalledTimes(1));
  const key = portraitKey(req, 1);
  act(() => putPortrait(key, PORTRAIT_FAILED));
  expect(queryByText('Sprite')).not.toBeNull();
  act(() => forgetPortrait(key));
  expect(queryByText('Sprite')).toBeNull();
  await waitFor(() => expect(requestPortrait).toHaveBeenCalledTimes(2));
});
