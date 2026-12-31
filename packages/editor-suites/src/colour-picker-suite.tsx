import type { ColourPickerProps } from '@liveworkspace/workbench/components/colour/ColourPicker';
import { standardGroup } from '@liveworkspace/workbench/components/colour/colour-options';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentType, Provider } from 'react';
import { describe, expect, it, vi } from 'vitest';

export type ColourPickerBindings = {
  ColourPicker: ComponentType<ColourPickerProps>;
  EditorContext: { Provider: Provider<never> };
  /** The editor's context with the Ocean theme in force. */
  oceanEditor: () => object;
  /** The Ocean theme's colours. */
  oceanColours: readonly string[];
  /** Whether focus previews a swatch from the first, or only once a key has moved it. */
  previewsFirstFocus: boolean;
  /** Whether + opens the custom colour editor on the swatch in force. */
  startsOnSwatch: boolean;
};

/** A product's binding of the colour picker: its theme, and where a custom colour is kept. */
export function describeColourPicker({
  ColourPicker,
  EditorContext,
  oceanEditor,
  oceanColours,
  previewsFirstFocus,
  startsOnSwatch,
}: ColourPickerBindings): void {
  const InEditor = EditorContext.Provider as unknown as Provider<object>;
  const inOcean = (props: Partial<ColourPickerProps>) =>
    render(
      <InEditor value={oceanEditor()}>
        <ColourPicker label="Colour" value={null} onPick={vi.fn()} {...props} />
      </InEditor>,
    );

  describe('the Theme Palette', () => {
    it('shows the editor’s theme colours first in the editor, whatever the surface', () => {
      inOcean({ standard: [standardGroup('strong', 'light', 'hex')] });
      const theme = within(screen.getByRole('group', { name: 'Theme Palette' })).getAllByRole(
        'button',
      );
      expect(theme).toHaveLength(oceanColours.length);
      // Before the standard colours.
      const colours = screen.getByRole('group', { name: 'Standard Colours' });
      expect(
        screen.getByRole('group', { name: 'Theme Palette' }).compareDocumentPosition(colours) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it('leaves out of Custom colours a colour the Theme Palette already offers', () => {
      const themeHex = oceanColours[0]!.toLowerCase();
      inOcean({ yours: [themeHex, '#123456'] });
      const yours = within(screen.getByRole('group', { name: 'Custom Colours' }))
        .getAllByRole('button')
        .map((b) => b.getAttribute('aria-label'));
      expect(yours).toEqual(['#123456', 'Add a custom colour']);
    });

    it('shows a surface’s own Theme Palette instead, and none outside the editor', () => {
      inOcean({ theme: [{ id: 'slot-1', colour: '#ff0000', label: 'Red' }] });
      expect(
        within(screen.getByRole('group', { name: 'Theme Palette' })).getAllByRole('button'),
      ).toHaveLength(1);
      cleanup();
      render(<ColourPicker label="Colour" value={null} onPick={vi.fn()} />);
      expect(screen.queryByRole('group', { name: 'Theme Palette' })).toBeNull();
    });
  });

  describe('a colour picked with +', () => {
    it('joins the item’s custom colours, then is picked', () => {
      const addCustomColour = vi.fn();
      const onPick = vi.fn();
      render(
        <InEditor value={{ tabs: [], addCustomColour }}>
          <ColourPicker label="Colour" value={null} onPick={onPick} />
        </InEditor>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Add a custom colour' }));
      fireEvent.change(screen.getByRole('textbox', { name: 'Hex' }), {
        target: { value: '#ABCDEF' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Use' }));
      expect(addCustomColour).toHaveBeenCalledWith('#abcdef');
      expect(onPick).toHaveBeenCalledWith('#abcdef');
      // Focus goes back to +, never to the page, where Escape would reach the canvas.
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Add a custom colour' }),
      );
    });

    it('records nothing for a swatch picked from the groups', () => {
      const addCustomColour = vi.fn();
      render(
        <InEditor value={{ tabs: [], addCustomColour }}>
          <ColourPicker
            label="Colour"
            value={null}
            onPick={vi.fn()}
            standard={[standardGroup('strong', 'light', 'hex')]}
          />
        </InEditor>,
      );
      const standard = screen.getByRole('group', { name: 'Standard Colours' });
      fireEvent.click(within(standard).getByRole('button', { name: 'Blue' }));
      expect(addCustomColour).not.toHaveBeenCalled();
    });
  });

  it(`previews ${previewsFirstFocus ? 'the first focus' : 'focus only once a key has moved it'}`, () => {
    const onPreview = vi.fn();
    render(
      <ColourPicker
        label="Fill"
        value={null}
        onPick={vi.fn()}
        onPreview={onPreview}
        standard={[standardGroup('soft', 'light', 'hex')]}
      />,
    );
    fireEvent.focus(screen.getByRole('button', { name: 'Teal' }));
    expect(onPreview).toHaveBeenCalledTimes(previewsFirstFocus ? 1 : 0);
  });

  it(`+ opens the editor ${startsOnSwatch ? 'on the colour in force, a theme slot’s own hex included' : 'on no swatch’s colour'}`, () => {
    render(
      <ColourPicker
        label="Colour"
        value="accent"
        onPick={vi.fn()}
        theme={[{ id: 'accent', colour: '#A84A24', label: 'Accent' }]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add a custom colour' }));
    const { value } = screen.getByRole<HTMLInputElement>('textbox', { name: 'Hex' });
    expect(value === '#a84a24').toBe(startsOnSwatch);
  });
}
