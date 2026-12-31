// @vitest-environment jsdom
// The element menu's Backdrop (docs/specs/011-theme/page-designs.md "Backdrop per text box"): three tiles in the Text
// flyout, one commit a pick over the selection's texts.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livedocuments/document';
import type { ElementStyleOps } from '@liveworkspace/document-editor/lib/element-style-ops';
import { BackdropMenuSection, sharedBackdrop } from './BackdropMenuSection';

afterEach(cleanup);

const text = (id: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    type: 'text',
    x: 0,
    y: 0,
    width: 100,
    height: 30,
    label: 'Hi',
    ...extra,
  }) as unknown as Element;
type Map = (el: Element) => Element;

describe('BackdropMenuSection', () => {
  it('reads the shared choice, none when the texts differ', () => {
    expect(sharedBackdrop([text('a'), text('b')])).toBe('auto');
    expect(sharedBackdrop([text('a', { backdrop: 'on' })])).toBe('on');
    expect(sharedBackdrop([text('a', { backdrop: 'on' }), text('b')])).toBeNull();
  });

  it('commits the picked choice through the element style ops, Auto freeing the text', async () => {
    const commit = vi.fn<(map: Map, type: string) => void>();
    const ops = { commit } as unknown as ElementStyleOps;
    render(
      <BackdropMenuSection
        texts={[text('a', { backdrop: 'off' })]}
        ops={ops}
        accordion={{ open: true, onToggle: () => {} }}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: /^On/ }));
    expect(commit).toHaveBeenCalledWith(expect.any(Function), 'Backdrop');
    const [map] = commit.mock.calls[0]!;
    expect(map(text('a'))).toMatchObject({ backdrop: 'on' });
    fireEvent.click(screen.getByRole('button', { name: /^Auto/ }));
    const [free] = commit.mock.calls[1]!;
    expect('backdrop' in free(text('a', { backdrop: 'on' }))).toBe(false);
  });
});
