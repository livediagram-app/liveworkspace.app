// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { KnowledgeSuggestion } from '@liveknowledge/api-schema';
import { UiScaleProvider } from '@liveworkspace/workbench/components/providers/ui-scale';
import { UNSCALED } from '@liveworkspace/workbench/lib/ui-scale';
import { SuggestionReviewBar } from './SuggestionReviewBar';

afterEach(cleanup);

// docs/specs/007-editor/ui-scale.md "Behaviour": a message at the top starts under the toolbar at every size.
it('stays put at 100% and on a phone, and starts under a larger toolbar', () => {
  const suggestion = { id: 's1', agent: 'Scout' } as KnowledgeSuggestion;
  const noop = () => {};
  const at = (toolbar: number) => (
    <UiScaleProvider value={{ ...UNSCALED, toolbar }}>
      <SuggestionReviewBar
        suggestion={suggestion}
        canDecide
        accepting={false}
        dismissing={false}
        onAccept={noop}
        onDismiss={noop}
        onDone={noop}
      />
    </UiScaleProvider>
  );
  const { rerender } = render(at(1));
  const top = () => screen.getByRole('region').style.top;
  expect(top()).toBe('');
  rerender(at(1.15));
  expect(top()).toBe('');
  rerender(at(1.61));
  expect(parseFloat(top())).toBeGreaterThan(12 + 46 * 1.61);
});
