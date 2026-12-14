// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DocumentLiveIndex } from './LiveIndexRedirect';

afterEach(() => {
  vi.restoreAllMocks();
});

function land(href: string) {
  const replace = vi.fn();
  const url = new URL(href);
  vi.spyOn(window, 'location', 'get').mockReturnValue({
    href,
    origin: url.origin,
    replace,
  } as unknown as Location);
  render(<DocumentLiveIndex />);
  return replace;
}

// Each product's docs/specs/007-editor/new-document-route.md: bare `/live` is not the editor.
describe('DocumentLiveIndex', () => {
  it('sends anyone to /new', () => {
    expect(land('https://app.example.test/')).toHaveBeenCalledWith('https://app.example.test/new');
  });

  it("forwards a share link's code into the editor", () => {
    expect(land('https://app.example.test/?s=abc')).toHaveBeenCalledWith(
      'https://app.example.test/document/shared?s=abc',
    );
  });
});
