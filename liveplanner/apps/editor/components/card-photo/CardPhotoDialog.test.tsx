// @vitest-environment jsdom
// Add from Photo's dialog (docs/specs/026-plan/card-from-photo.md "The flow", "The checklist", "Share roles", "No AI",
// "Privacy"), the read mocked: the capture band with the source and privacy lines, a picked photo read into the
// checklist, a tick unticked, Add Card making the card, the run strip, the guest's sign-in nudge, No AI with no AI in
// it, a Participant's photo not kept, and the phone's capture sheet and split Add Card.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, type ItemTypeDef } from '@liveplanner/items';
import type { CardPhotoResponse } from '@liveplanner/api-schema';
import { fakeCodec } from '@liveworkspace/workbench/lib/import-images/test-fakes';
import { CARD_PHOTO_SIGN_IN, CardPhotoDialog, type CardPhotoAt } from './CardPhotoDialog';

const state = vi.hoisted(() => ({
  signedIn: true,
  aiOn: true,
  phone: false,
  canEdit: true,
  read: null as unknown as (body: unknown) => Promise<unknown>,
  catalogue: null as unknown,
  saveCatalogue: (_next: unknown) => {},
  openItem: (_id: string) => {},
}));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/components/plan/PlanContext', () => ({
  usePlan: () => ({
    canEdit: state.canEdit,
    ownerId: 'user_a',
    itemsScope: { ownerId: 'user_a', projectId: 'p1', shareCode: null },
    itemTypes: { catalogue: state.catalogue, saveCatalogue: state.saveCatalogue },
    announce: () => {},
    openItem: state.openItem,
  }),
}));
vi.mock('@liveworkspace/workbench/components/ai/ai-source-scope', () => ({
  useEditorAiScope: () => ({ teamId: null, signedIn: state.signedIn }),
  accountDoor: () => ({}),
}));
vi.mock('@liveworkspace/settings-ui/ai-source', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/settings-ui/ai-source')>()),
  useAiSource: () => ({ line: { kind: 'built-in', canChange: true }, act: null }),
  AiSource: ({ allowance }: { allowance?: string }) => <p data-ai-source-stub="">{allowance}</p>,
}));
vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ useAiEnabled: () => state.aiOn }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => state.phone,
}));
vi.mock('@/components/tier/plan-tier', () => ({ useOwnTier: () => ({ on: false }) }));
vi.mock('@/components/tier/use-ai-credits', () => ({
  useAiCredits: () => ({ spent: null, take: () => false, settle: () => {} }),
}));
vi.mock('@/components/tier/TierParts', () => ({
  AiCreditsLine: () => null,
  AiCreditsNotice: () => null,
}));
vi.mock('./card-photo-client', () => ({
  readPhoto: (_owner: string, body: unknown) => state.read(body),
}));
vi.mock('@liveworkspace/workbench/lib/import-images/browser-codec', () => ({
  createBrowserImageCodec: () => fakeCodec().codec,
}));
vi.mock('@liveworkspace/workbench/lib/blob-data-url', () => ({
  blobToDataUrl: async () => 'data:image/jpeg;base64,QUJD',
}));
const upload = vi.hoisted(() =>
  vi.fn(async () => ({ image: { id: 'img_1', byteSize: 100, contentType: 'image/webp' } })),
);
vi.mock('@/lib/api/images', () => ({ apiUploadImage: upload }));

const TASK: ItemTypeDef = {
  id: 'task',
  label: 'Task',
  newTitle: 'New task',
  glyph: ITEM_TYPES[0]?.glyph ?? 'task',
  color: '#2563eb',
  fields: ['title', 'description', 'f-tag'],
  custom: [{ id: 'f-tag', label: 'Asset Tag', kind: 'text' }],
};
const READ: CardPhotoResponse = {
  card: {
    title: 'Office chair',
    description: 'Black mesh.',
    labels: [],
    fields: { 'f-tag': 'LW-1' },
  },
  dropped: 0,
  provider: 'built-in',
};

let add: ReturnType<typeof vi.fn>;
const at = (): CardPhotoAt => ({
  status: 'todo',
  laneKey: '',
  columnName: 'To Do',
  firstTypeId: 'task',
  add: add as unknown as CardPhotoAt['add'],
});
const photo = () => new File([new Uint8Array(100)], 'chair.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  state.signedIn = true;
  state.aiOn = true;
  state.phone = false;
  state.canEdit = true;
  state.read = vi.fn(async () => READ);
  state.catalogue = { version: 1, types: [TASK] };
  state.saveCatalogue = vi.fn();
  state.openItem = vi.fn();
  add = vi.fn(() => 'card_1');
  upload.mockClear();
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.clearAllMocks());

const pick = (container: HTMLElement) =>
  fireEvent.change(container.ownerDocument.querySelector('[data-card-photo-picker]')!, {
    target: { files: [photo()] },
  });

describe('on a desktop', () => {
  it('captures, reads, reviews and adds, the photo on the card', async () => {
    const { baseElement } = render(<CardPhotoDialog at={at()} types={[TASK]} onClose={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Add from Photo' })).toBeTruthy();
    expect(screen.getByText('Drop a photo here, or paste one')).toBeTruthy();
    expect(screen.getByText(/Uses one of your 30 built-in AI questions a day/)).toBeTruthy();
    expect(screen.getByText(/Your photo is sent to Built-in AI to suggest the card/)).toBeTruthy();
    pick(baseElement);
    const tick = await screen.findByRole('checkbox', { name: 'Use the suggested Asset Tag' });
    expect(tick.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByAltText('The photo for this card')).toBeTruthy();
    expect(screen.getByText('Suggested by AI')).toBeTruthy();
    // An Editor's Task can't hold the photo yet: Attachments turned on, said.
    expect(screen.getByText('Task cards will gain Attachments to hold the photo.')).toBeTruthy();
    fireEvent.click(tick);
    expect(tick.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Add Card' }));
    await screen.findByText('Added “Office chair” to To Do.');
    expect(upload).toHaveBeenCalledTimes(1);
    // Attachments turned on for Task, its own write before the card's.
    expect(state.saveCatalogue).toHaveBeenCalledWith(
      expect.objectContaining({
        types: [
          expect.objectContaining({ id: 'task', fields: expect.arrayContaining(['attachments']) }),
        ],
      }),
    );
    expect(add).toHaveBeenCalledWith(
      {
        type: 'task',
        fields: {
          title: 'Office chair',
          description: 'Black mesh.',
          attachments: [expect.objectContaining({ id: 'img_1', cover: true })],
        },
      },
      { open: false, after: null },
    );
    expect(await screen.findByRole('button', { name: 'Open “Office chair”' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(2);
  });

  it.each([
    [
      'the Add Card button',
      () => fireEvent.click(screen.getByRole('button', { name: 'Add Card' })),
    ],
    [
      'Ctrl Enter in the box',
      (box: HTMLElement) => fireEvent.keyDown(box, { key: 'Enter', ctrlKey: true }),
    ],
  ])('waits for a value its field doesn’t take, said by %s', async (_, press) => {
    const type: ItemTypeDef = {
      ...TASK,
      fields: [...TASK.fields, 'attachments', 'f-price'],
      custom: [...TASK.custom!, { id: 'f-price', label: 'Price', kind: 'currency' }],
    };
    const { baseElement } = render(<CardPhotoDialog at={at()} types={[type]} onClose={() => {}} />);
    pick(baseElement);
    const typed = async (text: string) => {
      fireEvent.click(await screen.findByRole('button', { name: 'Price' }));
      const box = screen.getByRole('textbox', { name: 'Price' });
      box.focus();
      fireEvent.change(box, { target: { value: text } });
      return box;
    };
    const box = await typed('a lot');
    if (_.startsWith('the')) fireEvent.blur(box);
    await act(async () => void press(box));
    expect(screen.getByText('Check Price: what you typed isn’t a value it takes.')).toBeTruthy();
    expect(add).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    fireEvent.blur(await typed('12.50'));
    expect(screen.queryByText(/^Check Price/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add Card' }));
    await screen.findByText('Added “Office chair” to To Do.');
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ fields: expect.objectContaining({ 'f-price': 12.5 }) }),
      expect.anything(),
    );
  });

  it('Add and Open closes the dialog before opening the card, so focus isn’t handed back behind its panel', async () => {
    const order: string[] = [];
    state.openItem = vi.fn(() => void order.push('open'));
    const onClose = vi.fn(() => void order.push('close'));
    const { baseElement } = render(<CardPhotoDialog at={at()} types={[TASK]} onClose={onClose} />);
    pick(baseElement);
    await screen.findByRole('checkbox', { name: 'Use the suggested Title' });
    fireEvent.click(screen.getByRole('button', { name: 'Add and Open' }));
    await waitFor(() => expect(order).toEqual(['close', 'open']));
    expect(state.openItem).toHaveBeenCalledWith('card_1');
    // The board adds it without opening it: the dialog opens it once it has closed.
    expect(add).toHaveBeenCalledWith(expect.anything(), { open: false, after: null });
  });

  // card-from-photo.md "The checklist": Ctrl or ⌘ Enter anywhere adds the card, with the value being typed.
  it.each([
    ['Description', 'description', 'Oak desk.'],
    ['Asset Tag', 'f-tag', 'LW-9'],
  ])('Ctrl+Enter while %s is typed adds the card with it', async (label, key, words) => {
    const { baseElement } = render(<CardPhotoDialog at={at()} types={[TASK]} onClose={() => {}} />);
    pick(baseElement);
    await screen.findByRole('checkbox', { name: 'Use the suggested Title' });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }));
    const box = document.activeElement as HTMLTextAreaElement;
    box.value = words;
    fireEvent.keyDown(box, { key: 'Enter', ctrlKey: true });
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(add.mock.calls[0]![0]).toMatchObject({ fields: { [key]: words } });
  });

  it('Cancel uploads nothing', async () => {
    const onClose = vi.fn();
    const { baseElement } = render(<CardPhotoDialog at={at()} types={[TASK]} onClose={onClose} />);
    pick(baseElement);
    await screen.findByRole('checkbox', { name: 'Use the suggested Title' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });

  it('a Participant’s photo isn’t kept, and says so', async () => {
    state.canEdit = false;
    const { baseElement } = render(<CardPhotoDialog at={at()} types={[TASK]} onClose={() => {}} />);
    pick(baseElement);
    expect(await screen.findByRole('switch', { name: 'Photo won’t be kept' })).toBeTruthy();
    expect(
      screen.getByText(/Task cards can’t hold photos, so this one won’t be kept/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Card' }));
    await screen.findByText('Added “Office chair” to To Do.');
    expect(upload).not.toHaveBeenCalled();
  });

  it('No AI: no source or privacy line, and the review opens empty, nothing read', async () => {
    state.aiOn = false;
    const { baseElement } = render(<CardPhotoDialog at={at()} types={[TASK]} onClose={() => {}} />);
    expect(screen.queryByText(/Your photo is sent to/)).toBeNull();
    pick(baseElement);
    expect(
      await screen.findByText('Fill in the card. The photo is kept on the card.'),
    ).toBeTruthy();
    expect(state.read).not.toHaveBeenCalled();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add Card' }).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText('Card title'), { target: { value: 'Chair' } });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Add Card' }).disabled).toBe(
      false,
    );
  });

  it('a guest is asked to sign in, in place of the capture band', () => {
    state.signedIn = false;
    render(<CardPhotoDialog at={at()} types={[TASK]} onClose={() => {}} />);
    expect(screen.getByText(CARD_PHOTO_SIGN_IN)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeTruthy();
    expect(screen.queryByText('Choose Photo')).toBeNull();
  });

  it('opens with a photo dropped on the cell, saying one at a time', async () => {
    render(
      <CardPhotoDialog
        at={{ ...at(), file: photo(), more: true }}
        types={[TASK]}
        onClose={() => {}}
      />,
    );
    await waitFor(() => expect(state.read).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('checkbox', { name: 'Use the suggested Title' })).toBeTruthy();
  });
});

describe('on a phone', () => {
  it('captures from a sheet, and Add Card is a split button with Take Another', async () => {
    state.phone = true;
    const { baseElement } = render(<CardPhotoDialog at={at()} types={[TASK]} onClose={() => {}} />);
    expect(screen.getByText('Fill the frame with the object, in good light')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Take Photo' })).toBeTruthy();
    expect(localStorage.getItem('liveplanner:card-photo:seen')).toBe('1');
    pick(baseElement);
    expect(await screen.findByRole('button', { name: 'Add Card and Take Another' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Keep Photo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retake' })).toBeTruthy();
  });
});
