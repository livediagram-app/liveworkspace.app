// @vitest-environment jsdom
// The window (feedback.md "The window"): the feelings' order and toggling, Send's gate, the reply switch and its email,
// the capture's round trip, sending, sent and each refusal. The capture and the request are stand-ins.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  capture: vi.fn(),
  send: vi.fn(),
}));

vi.mock('./capture', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./capture')>()),
  captureRedacted: mocks.capture,
}));
vi.mock('./send', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./send')>()),
  sendFeedback: mocks.send,
}));

const { FeedbackDialog, REFUSED, TIMED_OUT_WITH_SCREENSHOT } = await import('./FeedbackDialog');
const { FeedbackButton } = await import('./FeedbackButton');

const SHOT = {
  screenshot: { type: 'image/webp', data: 'AAAA' },
  url: 'blob:shot',
  width: 300,
  height: 200,
};

function open(email: string | null = null) {
  const onClose = vi.fn();
  const getToken = vi.fn(async () => (email ? 'tok' : null));
  render(
    <FeedbackDialog
      app="liveplanner"
      sender={{ email, getToken }}
      onClose={onClose}
      base="https://c.test/api/community"
    />,
  );
  return { onClose, getToken };
}

const send = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Send Feedback' });

beforeEach(() => {
  mocks.capture.mockReset();
  mocks.send.mockReset();
  mocks.send.mockResolvedValue('sent');
  URL.revokeObjectURL = vi.fn();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('FeedbackDialog', () => {
  it('wears the illustrated header and orders the feelings Frustrated to Love It', async () => {
    open();
    expect(await screen.findByRole('heading', { name: 'Send Feedback' })).toBeTruthy();
    expect(document.querySelector('[data-dialog-hero-art="feedback"]')).not.toBeNull();
    const faces = [...document.querySelectorAll('[data-feeling]')].map((b) => b.textContent);
    expect(faces).toEqual(['Frustrated', 'Confused', 'Okay', 'Happy', 'Love It']);
    // The explanation's label never says where it goes.
    expect(screen.queryByText(/description/i)).toBeNull();
  });

  it('picks and unpicks one feeling, and holds Send until a feeling or words are given', async () => {
    open();
    expect(send().disabled).toBe(true);
    const happy = await screen.findByRole('button', { name: 'Happy' });
    fireEvent.click(happy);
    expect(happy.getAttribute('aria-pressed')).toBe('true');
    expect(send().disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Okay' }));
    expect(happy.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Okay' }));
    expect(send().disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("What's Happening?"), { target: { value: 'Hi' } });
    expect(send().disabled).toBe(false);
  });

  it('sends the feeling, the words, the page and the app, never an email while the switch is off', async () => {
    open('sam@example.com');
    fireEvent.click(await screen.findByRole('button', { name: 'Love It' }));
    fireEvent.change(screen.getByLabelText("What's Happening?"), {
      target: { value: '  Great  ' },
    });
    fireEvent.click(send());
    expect(await screen.findByText("Thanks, We've Got It")).toBeTruthy();
    expect(mocks.send).toHaveBeenCalledWith(
      'https://c.test/api/community',
      { app: 'liveplanner', url: 'http://localhost:3000/', feeling: 'Love It', text: 'Great' },
      'tok',
    );
    expect(screen.getByText(/Thanks for taking the time/)).toBeTruthy();
    expect(screen.queryByText(/liveplanner/i)).toBeNull();
  });

  it("fills the email from the account behind the switch, and sends it only while it's on", async () => {
    open('Sam@Example.com');
    fireEvent.click(await screen.findByRole('button', { name: 'Okay' }));
    expect(screen.queryByLabelText(/Email Address/)).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'You Can Reply to Me by Email' }));
    const field = await screen.findByLabelText<HTMLInputElement>(/Email Address/);
    expect(field.value).toBe('Sam@Example.com');
    expect(screen.getByText(/from your account/)).toBeTruthy();
    fireEvent.click(send());
    expect(await screen.findByText(/We may reply to sam@example.com/)).toBeTruthy();
    expect(mocks.send.mock.calls[0]![1]).toMatchObject({ email: 'sam@example.com' });
  });

  it('holds a bad address back and says why', async () => {
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Okay' }));
    fireEvent.click(screen.getByRole('switch', { name: 'You Can Reply to Me by Email' }));
    fireEvent.change(await screen.findByLabelText(/Email Address/), { target: { value: 'nope' } });
    fireEvent.click(send());
    expect(await screen.findByText("That doesn't look like an email address.")).toBeTruthy();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it.each([
    ['rate_limited', REFUSED.rate_limited],
    ['unavailable', REFUSED.unavailable],
    ['too_large', REFUSED.too_large],
    ['timed_out', REFUSED.timed_out],
    ['failed', REFUSED.failed],
  ] as const)('keeps everything and says why on %s', async (outcome, words) => {
    mocks.send.mockResolvedValue(outcome);
    open();
    fireEvent.change(await screen.findByLabelText("What's Happening?"), { target: { value: 'x' } });
    fireEvent.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe(words);
    expect(screen.getByLabelText<HTMLTextAreaElement>("What's Happening?").value).toBe('x');
  });

  it('steps aside for the overlay, shows the capture it sends, and retakes or removes it', async () => {
    mocks.capture.mockResolvedValue(SHOT);
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Capture Part of the Screen/ }));
    expect(await screen.findByRole('toolbar', { name: 'Capture' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Whole Screen' }));
    const preview = await screen.findByAltText<HTMLImageElement>(/capture that will be sent/);
    expect(preview.src).toBe('blob:shot');
    expect(screen.getByText("Text hidden. This is exactly what we'll see.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("What's Happening?"), { target: { value: 'x' } });
    fireEvent.click(send());
    await screen.findByText("Thanks, We've Got It");
    expect(mocks.send.mock.calls[0]![1]).toMatchObject({ screenshot: SHOT.screenshot });
  });

  it('keeps the words and the capture when a send runs out of time, and offers to drop the capture', async () => {
    mocks.capture.mockResolvedValue(SHOT);
    mocks.send.mockResolvedValue('timed_out');
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Capture Part of the Screen/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Whole Screen' }));
    await screen.findByAltText(/capture that will be sent/);
    fireEvent.change(screen.getByLabelText("What's Happening?"), { target: { value: 'x' } });
    fireEvent.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe(TIMED_OUT_WITH_SCREENSHOT);
    expect(screen.getByLabelText<HTMLTextAreaElement>("What's Happening?").value).toBe('x');
    expect(screen.getByAltText(/capture that will be sent/)).toBeTruthy();
  });

  it('cancels the overlay back to the window, and says when a capture fails', async () => {
    mocks.capture.mockResolvedValue(null);
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Capture Part of the Screen/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    fireEvent.click(await screen.findByRole('button', { name: /Capture Part of the Screen/ }));
    const surface = document.querySelector('[data-feedback-area-surface]')!;
    fireEvent.pointerDown(surface, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(surface, { clientX: 200, clientY: 200 });
    fireEvent.click(screen.getByRole('button', { name: 'Use This Area' }));
    expect(await screen.findByText(/couldn't be captured/)).toBeTruthy();
    expect(mocks.capture).toHaveBeenCalledWith({ x: 10, y: 10, width: 190, height: 190 });
  });

  it('removes a capture and releases its preview', async () => {
    mocks.capture.mockResolvedValue(SHOT);
    open();
    fireEvent.click(await screen.findByRole('button', { name: /Capture Part of the Screen/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Whole Screen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    expect(await screen.findByRole('button', { name: /Capture Part of the Screen/ })).toBeTruthy();
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:shot'));
    fireEvent.click(screen.getByRole('button', { name: /Capture Part of the Screen/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Whole Screen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retake' }));
    expect(await screen.findByRole('toolbar', { name: 'Capture' })).toBeTruthy();
  });

  it('closes on Cancel, and Done once sent', async () => {
    const { onClose } = open();
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Happy' }));
    await act(async () => {
      fireEvent.click(send());
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('FeedbackButton', () => {
  it('is a smiley alone, named Send Feedback, that opens the window and closes it', async () => {
    render(<FeedbackButton app="livediagram" className="btn" />);
    const button = screen.getByRole('button', { name: 'Send Feedback' });
    expect(button.className).toBe('btn');
    expect(button.textContent).toBe('');
    fireEvent.pointerEnter(button);
    fireEvent.focus(button);
    fireEvent.click(button);
    expect(await screen.findByRole('heading', { name: 'Send Feedback' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Send Feedback' })).toBeNull(),
    );
  });

  it("draws the landing rail's look under the switch", () => {
    render(<FeedbackButton app="liveworkspace" look="rail" />);
    expect(screen.getByRole('button', { name: 'Send Feedback' }).className).toContain('h-8 w-8');
  });
});
