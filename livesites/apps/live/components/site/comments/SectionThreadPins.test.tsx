// @vitest-environment jsdom
// A section pin says who wrote last (docs/specs/030-site/section-comments.md "On the canvas"): the assistant when an AI
// did, never the person whose token it used (Work Tracker 2144).
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { newSectionThreadHost, type SectionThreadHost } from '@livesites/design/site';
import { blankSite, kindLabel } from '@livesites/templates/site';
import { SectionThreadPins } from './SectionThreadPins';

const root = document.createElement('div');
root.innerHTML = '<div data-section="s1"></div>';
vi.mock('../frame-geometry', () => ({
  frameHost: () => null,
  frameOf: () => ({ root, toFrame: () => ({ top: 10 }) }),
}));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));

it('names the assistant that wrote last', () => {
  const site = blankSite();
  const section = { ...site.sections[0]!, id: 's1' };
  const withPin = { ...site, sections: [section] };
  const host: SectionThreadHost = {
    ...newSectionThreadHost(withPin, 's1', kindLabel)!,
    commentThread: {
      resolved: false,
      comments: [
        {
          id: 'c',
          text: 'Checked',
          createdAt: 1,
          authorName: 'Priya',
          authorColor: '#000',
          ai: true,
          agent: 'Claude Code',
        },
      ],
    },
  };
  render(
    <SectionThreadPins
      site={withPin}
      pageId={section.pageId}
      frame="desktop"
      frameWidth={1200}
      zoom={1}
      hosts={new Map([['s1', host]])}
      onToggle={vi.fn()}
    />,
  );
  const pin = screen.getByRole('button', { name: /latest from Claude Code$/ });
  expect(pin.textContent).toBe('CC');
});
