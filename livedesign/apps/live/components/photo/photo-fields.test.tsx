// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CurvesEditor } from './CurvesEditor';
import { KernelCell } from './PhotoApplyDialogs';
import { NumberField } from './PhotoSizeDialogs';

// docs/specs/031-photo/photo-adjustments.md "The adjustments" Curves, "Filters" Custom; photo-pages.md "Image Size".
afterEach(() => cleanup());

const field = () => screen.getByRole('spinbutton') as HTMLInputElement;

it('keeps what is typed in a kernel cell while a minus sign waits for its number', () => {
  const Cell = () => {
    const [v, setV] = useState(3);
    return <KernelCell label="Cell" value={v} onChange={setV} />;
  };
  render(<Cell />);
  // A lone minus sign reads as empty in a number field.
  fireEvent.change(field(), { target: { value: '' } });
  expect(field().value).toBe('');
  fireEvent.change(field(), { target: { value: '-1' } });
  fireEvent.blur(field());
  expect(field().value).toBe('-1');
});

it('keeps a typed percent while the size is worked to whole pixels', () => {
  const Percent = () => {
    const [px, setPx] = useState(1001);
    return (
      <NumberField
        label="Width"
        value={(px / 1001) * 100}
        onChange={(v) => setPx(Math.round((v / 100) * 1001))}
        unit="%"
      />
    );
  };
  render(<Percent />);
  fireEvent.change(field(), { target: { value: '50' } });
  expect(field().value).toBe('50');
  fireEvent.blur(field());
  expect(field().value).toBe('50.05');
});

it('takes the curve\u2019s point at an input to where it is pressed, never a second there', () => {
  const seen: [number, number][][] = [];
  render(
    <CurvesEditor
      points={[
        [0, 0],
        [255, 255],
      ]}
      onChange={(p) => seen.push(p)}
    />,
  );
  const svg = screen.getByRole('img') as unknown as SVGSVGElement;
  svg.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200 }) as DOMRect;
  svg.setPointerCapture = () => {};
  fireEvent.pointerDown(svg, { clientX: 0, clientY: 100, pointerId: 1 });
  expect(seen).toEqual([
    [
      [0, 128],
      [255, 255],
    ],
  ]);
});
