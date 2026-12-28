// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createLinkCard, type LinkCardElement } from '@livehuddle/document';
import { LinkCardView } from './LinkCardView';

const card = (url: string, meta: LinkCardElement['meta']): LinkCardElement => ({
  ...createLinkCard(0, 0),
  id: 'card',
  link: { kind: 'url', url },
  meta,
});
const preview = (host: string) => ({
  url: `https://${host}/`,
  title: `${host} title`,
  image: `https://${host}/og.png`,
});

// livediagram/docs/specs/009-elements/link-cards.md: a preview belongs to the address it was read from.
describe('LinkCardView when its link changes', () => {
  it('names the new address, not the old page, until its own preview arrives', () => {
    render(<LinkCardView element={card('https://b.example/', preview('a.example'))} />);
    expect(screen.getByText('b.example')).toBeTruthy();
    expect(screen.queryByText('a.example title')).toBeNull();
  });

  it('shows the new preview picture after the last one failed to load', () => {
    const { container, rerender } = render(
      <LinkCardView element={card('https://a.example/', preview('a.example'))} />,
    );
    fireEvent.error(container.querySelector('img')!);
    expect(container.querySelector('img')).toBeNull();
    rerender(<LinkCardView element={card('https://b.example/', preview('b.example'))} />);
    expect(container.querySelector('img')!.getAttribute('src')).toBe('https://b.example/og.png');
  });
});
