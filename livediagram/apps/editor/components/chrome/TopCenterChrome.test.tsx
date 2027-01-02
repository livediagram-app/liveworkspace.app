// @vitest-environment jsdom

// The top-centre stack's start (docs/specs/007-editor/toolbar-layout.md "Layout details"): under the strip, and
// under the tray while anything hangs in it (an empty tab's Show Templates), so the tray never covers the Offline
// banner on a phone.
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  PaletteTray,
  useUnderDockPill,
} from '@liveworkspace/workbench/components/chrome/PaletteTray';
import { TopCenterChrome } from './TopCenterChrome';

afterEach(cleanup);

const stack = (container: HTMLElement) =>
  container.querySelector('[data-top-center-stack]')!.className;
const box = { left: 91, width: 208, top: 12, bottom: 58 };
// No tool armed and no mode: only the role matters here.
const idle = {
  pendingDraw: null,
  onCancelDraw: () => {},
  onExitFormatTool: () => {},
  canvasTool: undefined,
  formatSourceId: null,
} as unknown as ComponentProps<typeof TopCenterChrome>;

describe('TopCenterChrome', () => {
  it('starts under the strip with nothing in the tray', () => {
    const { container } = render(<TopCenterChrome {...idle} readOnly={false} />);
    expect(stack(container)).toContain('top-[4.25rem]');
  });

  it("starts under the tray while an empty tab's tray hangs from the strip", () => {
    const { container, rerender } = render(
      <>
        <TopCenterChrome {...idle} readOnly={false} />
        <PaletteTray box={box} standing lead={<span />}>
          Tab 1 is empty
        </PaletteTray>
      </>,
    );
    expect(stack(container)).toContain('top-[6.75rem]');
    rerender(<TopCenterChrome {...idle} readOnly={false} />);
    expect(stack(container)).toContain('top-[4.25rem]');
  });

  it('starts at the top for a Viewer, who has no strip', () => {
    const { container } = render(<TopCenterChrome {...idle} readOnly />);
    expect(stack(container)).not.toContain('top-[6.75rem]');
    expect(stack(container)).not.toContain('top-[4.25rem]');
  });

  describe('with the Draw dock at the top', () => {
    function Pill() {
      useUnderDockPill({ top: 12 }, 900);
      return null;
    }

    it('starts under the dock, and under a standing pill while one sits below it', () => {
      const { container, rerender } = render(
        <TopCenterChrome {...idle} readOnly={false} dockOnTop />,
      );
      expect(stack(container)).toContain('top-[4.25rem]');
      rerender(
        <>
          <TopCenterChrome {...idle} readOnly={false} dockOnTop />
          <Pill />
        </>,
      );
      expect(stack(container)).toContain('top-[7.25rem]');
      rerender(<TopCenterChrome {...idle} readOnly={false} dockOnTop />);
      expect(stack(container)).toContain('top-[4.25rem]');
    });

    it('keeps a mode banner just under the dock, since the pill steps aside for it', () => {
      const { container } = render(
        <>
          <TopCenterChrome {...idle} canvasTool="format" readOnly={false} dockOnTop />
          <Pill />
        </>,
      );
      expect(stack(container)).toContain('top-[4.25rem]');
    });
  });
});
