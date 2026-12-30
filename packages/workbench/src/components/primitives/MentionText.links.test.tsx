// @vitest-environment jsdom
// A comment's web addresses as links (liveworkspace/docs/specs/022-interface-design/linked-text.md), beside its
// mention chips (docs/specs/012-collaboration/comment-mentions.md "Reading a mention").
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MentionText } from './MentionText';

afterEach(cleanup);
const SAM = { userId: 'u1', name: 'Sam', handle: 'sam' };

describe("a comment's links", () => {
  it('links a web address and keeps the mention beside it a chip', () => {
    const { container } = render(
      <MentionText
        text="@sam see https://example.com/a. Thanks @sam"
        mentions={[SAM]}
        chipClassName="chip"
      />,
    );
    expect(screen.getByRole('link').getAttribute('href')).toBe('https://example.com/a');
    expect([...container.querySelectorAll('.chip')].map((c) => c.textContent)).toEqual([
      '@sam',
      '@sam',
    ]);
    expect(container.textContent).toBe('@sam see https://example.com/a. Thanks @sam');
  });

  it('keeps an @handle inside an address part of the address', () => {
    const { container } = render(
      <MentionText text="https://example.com/@sam" mentions={[SAM]} chipClassName="chip" />,
    );
    expect(screen.getByRole('link').textContent).toBe('https://example.com/@sam');
    expect(container.querySelector('.chip')).toBeNull();
  });

  it('draws the link in the colour its place asks for', () => {
    render(<MentionText text="https://example.com" linkClassName="text-inherit" />);
    expect(screen.getByRole('link').className).toContain('text-inherit');
  });
});
