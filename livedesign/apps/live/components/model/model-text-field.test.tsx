// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModelTextField } from './model-text-field';

// docs/specs/032-model/model-pages.md "The Part panel": what is typed in a text part reaches the model.
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function field(onType = vi.fn(async () => {})) {
  const onDone = vi.fn();
  const view = render(
    <ModelTextField
      text="Old"
      max={40}
      disabled={false}
      inputRef={createRef()}
      onType={onType}
      onDone={onDone}
    />,
  );
  const type = (value: string) =>
    fireEvent.change(screen.getByLabelText('Text'), { target: { value } });
  return { ...view, onType, onDone, type };
}

const closing = () => {
  const e = new Event('beforeunload', { cancelable: true });
  act(() => void window.dispatchEvent(e));
  return e.defaultPrevented;
};

describe('words typed in a text part', () => {
  it('are drawn though the panel goes before the pause (another part picked)', async () => {
    const f = field();
    f.type('New');
    f.unmount();
    expect(f.onType).toHaveBeenCalledExactlyOnceWith('New');
    await vi.advanceTimersByTimeAsync(1000);
    expect(f.onType).toHaveBeenCalledTimes(1);
    expect(f.onDone).toHaveBeenCalled();
  });

  it('are asked about by a closing page until they are on the model', async () => {
    let drawn = () => {};
    const f = field(vi.fn(() => new Promise<void>((resolve) => (drawn = resolve))));
    expect(closing()).toBe(false);
    f.type('New');
    expect(closing()).toBe(true);
    drawn();
    await vi.advanceTimersByTimeAsync(10);
    expect(closing()).toBe(false);
  });
});
