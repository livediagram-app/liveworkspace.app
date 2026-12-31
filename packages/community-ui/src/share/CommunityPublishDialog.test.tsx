// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// The publish dialog's validation (docs/specs/025-community/community.md "Publishing"): a problem is
// shown on its field, a failed submit takes the person there, and a worker refusal about a field lands
// on that field too, while one that is not sits in the footer.

vi.mock('./CommunityCardPreview', () => ({ CommunityCardPreview: () => null }));

import { bindHelpOpened } from '@liveworkspace/ui';
import { testHost, withHost } from '../test/host';
import { CommunityRequestError } from './owner-client';
import { CommunityPublishDialog } from './CommunityPublishDialog';

beforeAll(() => {
  // jsdom has no layout: the dialog scrolls a field into view before focusing it.
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

const author = { name: 'Ada', color: '#f97316', picture: null };

function open(onPublish = vi.fn()) {
  render(
    withHost(
      <CommunityPublishDialog
        post={null}
        documentName="Birthday Card"
        author={author}
        onPublish={onPublish}
        onClose={() => {}}
      />,
    ),
  );
  return onPublish;
}

const description = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: /description/i });
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Share to Community' }));

describe('CommunityPublishDialog validation', () => {
  it('shows nothing until the first submit', () => {
    open();
    expect(screen.queryByText(/more characters/)).toBeNull();
    expect(description().getAttribute('aria-invalid')).toBeNull();
  });

  it('marks every field with a problem, says how to fix it, and focuses the first', () => {
    const onPublish = open();
    fireEvent.change(description(), { target: { value: 'Too short.' } });
    submit();
    expect(onPublish).not.toHaveBeenCalled();
    const message = screen.getByText('Add 10 more characters (at least 20).');
    expect(description().getAttribute('aria-invalid')).toBe('true');
    expect(description().getAttribute('aria-describedby')).toContain(message.id);
    expect(screen.getByText('Choose the category that fits best.')).toBeTruthy();
    expect(document.activeElement).toBe(description());
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('clears a message as soon as its field is fixed', () => {
    open();
    fireEvent.change(description(), { target: { value: 'Too short.' } });
    submit();
    fireEvent.change(description(), {
      target: { value: 'Long enough to describe the document well.' },
    });
    expect(screen.queryByText(/more characters/)).toBeNull();
    expect(description().getAttribute('aria-invalid')).toBeNull();
  });

  it('puts a worker field refusal on its field, and any other refusal in the footer', async () => {
    const onPublish = vi
      .fn()
      .mockRejectedValueOnce(new CommunityRequestError(400, 'invalid_description'))
      .mockRejectedValueOnce(new CommunityRequestError(409, 'empty_document'));
    open(onPublish);
    fireEvent.change(description(), {
      target: { value: 'Long enough to describe the document well.' },
    });
    fireEvent.click(screen.getByRole('radio', { name: /Retrospectives/ }));
    submit();
    await waitFor(() => expect(description().getAttribute('aria-invalid')).toBe('true'));
    // Focus lands on it once the form is enabled again (it was disabled while saving).
    await waitFor(() => expect(document.activeElement).toBe(description()));
    expect(description().disabled).toBe(false);
    submit();
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Add something to your first tab before sharing: it is the picture on your Community card.',
    );
  });
});

describe('CommunityPublishDialog anonymous', () => {
  const fill = () => {
    fireEvent.change(description(), {
      target: { value: 'Long enough to describe the document well.' },
    });
    fireEvent.click(screen.getByRole('radio', { name: /Retrospectives/ }));
  };
  const toggle = () => screen.getByRole('switch', { name: /Share Anonymously/ });

  it('shares anonymously unless the author turns it off', async () => {
    const onPublish = vi.fn(async (_input: unknown) => ({ id: 'p1' }) as never);
    open(onPublish);
    fill();
    expect(toggle().getAttribute('aria-checked')).toBe('true');
    submit();
    await waitFor(() => expect(onPublish).toHaveBeenCalled());
    expect(onPublish.mock.calls[0]![0]).toMatchObject({ anonymous: true });
  });

  it('sends anonymous false once switched off', async () => {
    const onPublish = vi.fn(async (_input: unknown) => ({ id: 'p1' }) as never);
    open(onPublish);
    fill();
    fireEvent.click(toggle());
    submit();
    await waitFor(() => expect(onPublish).toHaveBeenCalled());
    expect(onPublish.mock.calls[0]![0]).toMatchObject({ anonymous: false });
  });
});

// The header's Help sends the one help-opened event the app binds (@liveworkspace/ui/help-opened), as the host's help
// link did when the header drew that: `UI·Opened·community` through the editor's telemetry.
describe('CommunityPublishDialog Help', () => {
  it('sends one help-opened event, with the sharing article’s path', () => {
    const opened = vi.fn();
    bindHelpOpened(opened);
    try {
      open();
      fireEvent.click(screen.getByRole('link', { name: 'Learn about sharing to the Community' }));
      expect(opened.mock.calls).toEqual([['collaboration/sharing/community']]);
    } finally {
      bindHelpOpened(() => {});
    }
  });
});

describe('publishing from a shared space', () => {
  const show = (sharedFrom: string | null, over: { track?: () => void } = {}) => {
    const onPublish = vi.fn(async () => ({ id: 'p1', title: 'T', category: 'meetings' }) as never);
    render(
      withHost(
        <CommunityPublishDialog
          post={null}
          documentName="Birthday Card"
          author={author}
          sharedFrom={sharedFrom}
          onPublish={onPublish}
          onClose={() => {}}
        />,
        testHost({ track: over.track }),
      ),
    );
  };

  it('says before the form whose the document is, and that anyone will see and copy it', () => {
    show('Design');
    const notice = document.querySelector('[data-callout="warning"]');
    expect(notice?.textContent).toBe(
      'This canvas belongs to Design, not only to you. Once you share it, anyone, with or without an account, will be able to see it and copy it.',
    );
    // Ahead of the first field.
    const title = screen.getByRole('textbox', { name: 'Title' });
    expect(notice!.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('You or the space’s admins can remove it at any time.')).toBeTruthy();
    cleanup();
    show(null);
    expect(document.querySelector('[data-callout="warning"]')).toBeNull();
    expect(screen.getByText('You can remove it at any time.')).toBeTruthy();
  });

  it('counts where a first publish came from', async () => {
    for (const [from, type] of [
      [null, 'MyWork'],
      ['Design', 'SharedSpace'],
    ] as const) {
      const track = vi.fn();
      show(from, { track });
      fireEvent.change(description(), {
        target: { value: 'Long enough to describe the document well.' },
      });
      fireEvent.click(screen.getByRole('radio', { name: /Retrospectives/ }));
      submit();
      await screen.findByText('Shared to the Community');
      expect(track).toHaveBeenCalledWith('Published', type);
      cleanup();
    }
  });
});
