// @vitest-environment jsdom
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LinkedText } from './LinkedText';

// liveworkspace/docs/specs/022-interface-design/linked-text.md
describe('LinkedText', () => {
  it('opens an address in a new tab, with nothing handed to it', () => {
    render(<LinkedText text="See https://example.com/a, thanks" />);
    const link = screen.getByRole('link', { name: 'https://example.com/a' });
    expect(link.getAttribute('href')).toBe('https://example.com/a');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('draws markup as the text it is, and an unsafe address as text', () => {
    const text = '<img src=x onerror=alert(1)> [go](javascript:alert(1)) javascript:alert(1)';
    const { container } = render(<LinkedText text={text} />);
    expect(container.textContent).toBe(text);
    expect(container.querySelector('a, img')).toBeNull();
  });

  it('breaks a long address, and shows where the keyboard is', () => {
    render(<LinkedText text={`https://example.com/${'a'.repeat(400)}`} />);
    const { className } = screen.getByRole('link');
    expect(className).toContain('[overflow-wrap:anywhere]');
    expect(className).toContain('focus-visible:outline-2');
    expect(className).toContain('underline');
  });

  it('takes its place’s colour and rel, and draws the words between as asked', () => {
    render(
      <LinkedText
        text="hi [a](https://a.com)"
        linkClassName="text-inherit"
        rel="noopener noreferrer nofollow"
        plain={(t) => <b>{t}</b>}
      />,
    );
    const link = screen.getByRole('link', { name: 'a' });
    expect(link.className).toContain('text-inherit');
    expect(link.className).not.toContain('text-brand');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer nofollow');
    expect(document.querySelector('b')?.textContent).toBe('hi ');
  });

  it('keeps a press to itself, still followed by the browser, and lets other keys by', () => {
    const heard = vi.fn();
    render(
      <div
        onClick={heard}
        onDoubleClick={heard}
        onPointerDown={heard}
        onContextMenu={heard}
        onKeyDown={heard}
      >
        <LinkedText text="https://a.com" />
      </div>,
    );
    const link = screen.getByRole('link');
    // jsdom follows no link: the click is only checked for not being stopped from its default.
    const click = createEvent.click(link);
    fireEvent(link, click);
    expect(click.defaultPrevented).toBe(false);
    fireEvent.doubleClick(link);
    fireEvent.pointerDown(link);
    fireEvent.contextMenu(link);
    fireEvent.keyDown(link, { key: 'Enter' });
    expect(heard).not.toHaveBeenCalled();
    fireEvent.keyDown(link, { key: 'Escape' });
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
