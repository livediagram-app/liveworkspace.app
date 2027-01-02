// The logo an Offline item shows where nothing is drawn of it (one-explorer.md "Offline previews", Work Tracker 2196).
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { APPS } from '@liveworkspace/index-client';
import { siteOf } from '../words';
import { LocalPreview } from './LocalPreview';

describe('LocalPreview', () => {
  it.each(APPS)('is %s’s own logo, drawn in place and never fetched', (app) => {
    const { container } = render(<LocalPreview app={app} iconSize={28} />);
    const box = container.querySelector<HTMLElement>('[data-local-preview]')!;
    expect(box.dataset.localPreview).toBe(app);
    expect(box.style.getPropertyValue('--local-accent')).toBe(siteOf(app).accent);
    expect(box.querySelectorAll('svg')).toHaveLength(1);
    expect(container.querySelector('img, image, use')).toBeNull();
  });

  it('is modest: 40 px at most on a large card, 30 px on a phone or a smaller one', () => {
    const logo = (iconSize: number) =>
      render(<LocalPreview app="livediagram" iconSize={iconSize} />).container.querySelector('svg')!
        .classList;
    expect(logo(36).contains('max-h-10')).toBe(true);
    expect(logo(36).contains('max-sm:max-h-[30px]')).toBe(true);
    for (const small of [14, 28]) expect(logo(small).contains('max-h-[30px]')).toBe(true);
  });

  it('carries the Offline mark only where asked', () => {
    const marks = (mark?: boolean) =>
      render(
        <LocalPreview app="livediagram" iconSize={14} mark={mark} />,
      ).container.querySelectorAll('[data-offline-mark]');
    expect(marks()).toHaveLength(0);
    expect(marks(true)).toHaveLength(1);
  });
});
