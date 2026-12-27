// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ImportDropZone } from './ImportDropZone';

afterEach(cleanup);

it('stays lit while a dragged file moves over what is inside the area, and goes out when it leaves', () => {
  const { getByRole } = render(
    <ImportDropZone label="Drop a file" onChoose={vi.fn()} onDropData={vi.fn()} />,
  );
  const area = getByRole('button', { name: 'Drop a file' });
  fireEvent.dragOver(area);
  expect(area.className).toContain('border-brand-400');
  // jsdom's drag events carry no relatedTarget, so a mouse event stands in.
  fireEvent(area, new MouseEvent('dragleave', { bubbles: true, relatedTarget: area.firstChild }));
  expect(area.className).toContain('border-brand-400');
  fireEvent.dragLeave(area);
  expect(area.className).not.toContain('border-brand-400');
});
