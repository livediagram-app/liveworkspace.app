// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HINT_CARD_SURFACE } from '@liveworkspace/ui';
import { ChartReadout } from './ChartReadout';

describe('ChartReadout', () => {
  it('wears the hint card, light in light mode and dark in dark', () => {
    const { container } = render(
      <ChartReadout leftPct={50} topPct={20} label="Q1" value={0.1 + 0.2} />,
    );
    const card = container.firstElementChild!;
    expect(card.className).toContain(HINT_CARD_SURFACE);
    expect(card.className).not.toContain('bg-slate-900/95');
    expect(card.textContent).toBe('Q1: 0.3');
  });
});
