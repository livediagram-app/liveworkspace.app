// @vitest-environment jsdom
// A phone's Contents and guides sheet (liveworkspace/docs/specs/017-help/help-centre.md "Article pages"): a modal that
// holds the focus, closes on Escape and when one of its links is followed.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ArticleNavDrawer } from './ArticleShell';

describe('ArticleNavDrawer', () => {
  it('is a modal dialog named Article Navigation that takes the focus', () => {
    render(
      <ArticleNavDrawer onClose={() => {}}>
        <a href="#one">One</a>
      </ArticleNavDrawer>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Article Navigation' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(
      <ArticleNavDrawer onClose={onClose}>
        <a href="#one">One</a>
      </ArticleNavDrawer>,
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('closes when one of its links is followed, so the section is not left under it', () => {
    const onClose = vi.fn();
    render(
      <ArticleNavDrawer onClose={onClose}>
        <p>Contents</p>
        <a href="#share-links">Share Links</a>
      </ArticleNavDrawer>,
    );
    fireEvent.click(screen.getByText('Contents'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('link', { name: 'Share Links' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
