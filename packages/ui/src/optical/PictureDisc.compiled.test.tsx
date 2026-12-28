// @vitest-environment jsdom
// The avatar as the editors build it, through the React Compiler (livediagram/docs/specs/003-system-architecture/
// react-state-and-effects.md "The React Compiler").
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const { PictureDisc, resetPictureFailures } =
  await vi.importActual<typeof import('./PictureDisc')>('./PictureDisc?compiled');

afterEach(() => {
  cleanup();
  resetPictureFailures();
});

it('goes back to the initials when its picture fails to load, and says so everywhere the picture is shown', () => {
  const url = 'https://lh3.googleusercontent.com/a/one';
  const { container } = render(
    <>
      <PictureDisc pictureUrl={url} name="Ada">
        A
      </PictureDisc>
      <PictureDisc pictureUrl={url} name="Ada">
        A
      </PictureDisc>
    </>,
  );
  expect(container.querySelectorAll('img')).toHaveLength(2);
  fireEvent.error(container.querySelector('img')!);
  expect(container.querySelectorAll('img')).toHaveLength(0);
});
