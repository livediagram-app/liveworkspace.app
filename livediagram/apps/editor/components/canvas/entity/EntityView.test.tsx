// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createShape, type ShapeElement } from '@livediagram/document';
import { CanvasZoomProvider } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import { EntityView } from './EntityView';

describe('EntityView', () => {
  it('caps a long type at half the row so the field name keeps its room', () => {
    const element = {
      ...createShape('entity', 0, 0),
      entityFields: [{ name: 'created_at_utc', type: 'TIMESTAMP WITH TIME ZONE' }],
    } as ShapeElement;
    render(<EntityView element={element} textColor="#000" fontFamily={undefined} />);
    const type = screen.getByText('TIMESTAMP WITH TIME ZONE');
    expect(type.className).toContain('max-w-[50%]');
    expect(type.className).not.toContain('shrink-0');
    expect(screen.getByText('created_at_utc').className).toContain('min-w-0');
  });

  describe('zoomed out', () => {
    const element = {
      ...createShape('entity', 0, 0),
      entityFields: [
        { name: 'id', type: 'uuid', key: 'pk' },
        { name: 'email', type: 'text' },
      ],
    } as ShapeElement;
    const at = (zoom: number, actions?: Parameters<typeof EntityView>[0]['actions']) =>
      render(
        <CanvasZoomProvider zoom={zoom}>
          <EntityView element={element} textColor="#000" fontFamily={undefined} actions={actions} />
        </CanvasZoomProvider>,
      );

    it('draws bars in place of the words below 40%', () => {
      const { container } = at(0.25);
      expect(screen.queryByText('email')).toBeNull();
      expect(screen.queryByText('uuid')).toBeNull();
      expect(container.querySelectorAll('[data-entity-bar-row]')).toHaveLength(2);
    });

    it('keeps the words at 40% and above', () => {
      const { container } = at(0.4);
      expect(screen.getByText('email')).toBeTruthy();
      expect(container.querySelectorAll('[data-entity-bar-row]')).toHaveLength(0);
    });

    it('keeps the words on an entity taking in-place edits', () => {
      at(0.25, { setFields: () => {}, startFieldArrow: () => {} });
      expect(screen.getByText('email')).toBeTruthy();
    });
  });
});
