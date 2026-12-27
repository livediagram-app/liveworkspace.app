// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { DEFAULT_AVATAR_CONFIG } from '../config';
import { drawFiguresFlat, flatFigure } from '../flat-figure';
import { AvatarWalker } from './AvatarWalker';

afterEach(() => {
  cleanup();
  flatFigure.set(null);
});

// docs/specs/008-canvas/3d-engine.md "Without WebGL".
it('draws the character’s sprite once there is no 3D scene to draw it, and only then', async () => {
  const { container } = render(
    <AvatarWalker
      pos={{ x: 0, y: 0 }}
      facing="down"
      config={DEFAULT_AVATAR_CONFIG}
      walking={false}
      stepFrame={0}
      standingOn={null}
      name="Guest"
    />,
  );
  expect(container.querySelector('[data-avatar-stand] svg')).toBeNull();
  await act(() => drawFiguresFlat());
  expect(container.querySelector('[data-avatar-stand] svg')).not.toBeNull();
  // Its chip stands over the whole sprite, not over a head foreshortened by the tilt.
  const box = container.querySelector<HTMLElement>('[data-figure]')!;
  expect(box.style.getPropertyValue('--avatar-head-rise')).toBe(
    box.style.getPropertyValue('--avatar-figure-h'),
  );
});
