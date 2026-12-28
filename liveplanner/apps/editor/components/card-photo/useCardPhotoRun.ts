'use client';

// Add from Photo's steps (docs/specs/026-plan/card-from-photo.md "The flow"): capture, reading, review, then the next
// photo of the run, until Close. A photo is made into its two copies in the browser; with AI it is read (one of Ask's
// questions on built-in AI), else the review opens empty to fill by hand. Every failure lands in the review with the
// photo kept and a callout saying why, so the card can still be added. The read in flight is dropped when the photo
// changes, Fill In Myself is pressed or the dialog closes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import {
  CARD_PHOTO_SLOW_MS,
  CARD_PHOTO_WORDS,
  typeIn,
  type CardPhotoUnreadable,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { CardPhotoRequest, CardPhotoResponse } from '@liveplanner/api-schema';
import type { AiKeyFailure } from '@liveworkspace/ai/key-failure';
import type { ImageCodec } from '@liveworkspace/workbench/lib/import-images/types';
import { DraftRefusal } from '@/components/describe/draft-client';
import { track } from '@/lib/telemetry';
import {
  PHOTO_NOT_IMAGE,
  PHOTO_ONE_AT_A_TIME,
  photoCopies,
  type PhotoCopies,
} from './card-photo-copies';
import {
  changeRow,
  markRow,
  reviewCleared,
  reviewOf,
  reviewProblem,
  reviewTitle,
  suggestionsSaid,
  switchType,
  toggleRow,
  type Review,
} from './card-photo-review';
import { addCardFromPhoto, type PhotoAddDeps } from './card-photo-add';
import type { PhotoHome } from './card-photo-review';

export const PHOTO_OFFLINE = 'You’re offline.';
export const PHOTO_OFFLINE_ADD = 'You’re offline. Add Card needs a connection to keep the photo.';
export const PHOTO_NOT_SENT = 'That didn’t work. Check your connection and try again.';
export const PHOTO_NOT_SET_UP =
  'AI isn’t set up here, so add the details yourself. The photo is kept on the card.';

export type Step = 'capture' | 'reading' | 'review' | 'next';

// Why the review opened without suggestions, said over the photo's foot.
export type PhotoCallout =
  | { kind: 'unavailable'; text: string }
  | { kind: 'failed'; text: string }
  | { kind: 'offline'; text: string }
  | { kind: 'limit'; text: string }
  | { kind: 'credits' }
  | { kind: 'key'; text: string }
  | { kind: 'unreadable'; reason: CardPhotoUnreadable; text: string };

export type RunCard = { id: string; title: string; thumb: string };

export type PhotoRunDeps = {
  types: readonly ItemTypeDef[];
  // The column's default type, the one a run starts with.
  firstTypeId: string;
  columnName: string;
  // AI may read (No AI off): with it off the review opens empty at once and nothing is sent.
  aiOn: boolean;
  codec: () => Promise<ImageCodec>;
  toDataUrl: (blob: Blob) => Promise<string>;
  // Posts a read (card-photo-client.ts readPhoto, as this person).
  send: (body: CardPhotoRequest, signal: AbortSignal) => Promise<CardPhotoResponse>;
  // The plan, its team and the AI picked: the rest of each read's body.
  request: Pick<CardPhotoRequest, 'projectId' | 'teamId' | 'ai'>;
  // Takes a failed read: true when the month's AI credits refused it (the notice says so).
  takeCredits: (error: unknown) => boolean;
  settleCredits: () => void;
  // Where the photo goes on a card of this type, for this person.
  homeOf: (type: ItemTypeDef) => PhotoHome;
  add: PhotoAddDeps;
  online: () => boolean;
  announce: (words: string) => void;
  now?: () => Date;
};

export function useCardPhotoRun(deps: PhotoRunDeps) {
  const depsRef = useLatest(deps);
  const [step, setStep] = useState<Step>('capture');
  const [copies, setCopies] = useState<PhotoCopies | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [bandSaid, setBandSaid] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [callout, setCallout] = useState<PhotoCallout | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [keyFailure, setKeyFailure] = useState<AiKeyFailure | null>(null);
  const [slow, setSlow] = useState(false);
  // The type a run is on: picked during a run, it carries to the next photo until Close (design point 8A).
  const [typeId, setTypeId] = useState(deps.firstTypeId);
  const [keep, setKeep] = useState(true);
  const [adding, setAdding] = useState(false);
  // Set in the press itself: two presses in one event (the title's Enter and the dialog's Ctrl or ⌘ Enter) see the
  // same render's \`adding\`, so the state alone let both add the card.
  const addingNow = useRef(false);
  const [addSaid, setAddSaid] = useState<string | null>(null);
  const [run, setRun] = useState<RunCard[]>([]);
  const [added, setAdded] = useState<string | null>(null);
  const reading = useRef<AbortController | null>(null);
  // The photo being made ready is the latest chosen: a later one, Change Photo or a closed dialog drops it, unsent.
  const chosen = useRef(0);
  const gone = useRef(false);
  // A read was sent for the photo in the review, and no card has been added from it yet (Closed's count).
  const readOpen = useRef(false);
  const urls = useRef<string[]>([]);

  const type = typeIn(deps.types, typeId);
  const home = deps.homeOf(type);

  useEffect(() => {
    track('Plan', 'Opened', 'CardFromPhoto');
    const made = urls.current;
    gone.current = false;
    return () => {
      gone.current = true;
      reading.current?.abort();
      for (const url of made) URL.revokeObjectURL(url);
    };
  }, []);

  useEffect(() => {
    if (step !== 'reading') return;
    const timer = setTimeout(() => setSlow(true), CARD_PHOTO_SLOW_MS);
    return () => clearTimeout(timer);
  }, [step]);

  const urlOf = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    urls.current.push(url);
    return url;
  };

  const toReview = useCallback((next: Review, said: PhotoCallout | null) => {
    setReview(next);
    setCallout(said);
    setStep('review');
  }, []);

  const read = useCallback(
    async (photo: PhotoCopies, forType: string) => {
      const d = depsRef.current;
      reading.current?.abort();
      const empty = reviewOf(typeIn(d.types, forType), null);
      if (!d.online()) {
        toReview(empty, { kind: 'offline', text: PHOTO_OFFLINE });
        return;
      }
      const stop = new AbortController();
      reading.current = stop;
      setStep('reading');
      setSlow(false);
      setCallout(null);
      setKeyFailure(null);
      setAddSaid(null);
      d.announce('Reading the photo');
      track('Plan', 'Used', 'CardFromPhoto');
      readOpen.current = true;
      try {
        const answer = await d.send(
          { ...d.request, typeId: forType, column: d.columnName, image: photo.ai },
          stop.signal,
        );
        if (stop.signal.aborted) return;
        setProvider(answer.provider);
        if ('unreadable' in answer) {
          const text = CARD_PHOTO_WORDS.unreadable[answer.unreadable];
          d.announce('Couldn’t read the photo');
          toReview(empty, { kind: 'unreadable', reason: answer.unreadable, text });
          return;
        }
        const next = reviewOf(typeIn(d.types, forType), {
          ...answer.card,
          dropped: answer.dropped,
        });
        d.announce(suggestionsSaid(next));
        toReview(next, null);
      } catch (error) {
        if (stop.signal.aborted) return;
        d.announce('Couldn’t read the photo');
        toReview(empty, calloutOf(error, d));
        if (error instanceof DraftRefusal && error.aiKey) setKeyFailure(error.aiKey);
      } finally {
        if (reading.current === stop) reading.current = null;
        d.settleCredits();
      }
    },
    [toReview, depsRef],
  );

  /** A photo chosen (picked, dropped, pasted, or taken). `more`: several were given, the first taken. */
  const choose = useCallback(
    async (file: File, more = false) => {
      const d = depsRef.current;
      reading.current?.abort();
      // A file the picker let through that says it isn't an image (a PDF, a text file): said on the band, as one the
      // browser can't open is. One with no type at all (a HEIC on some browsers) is tried.
      if (file.type !== '' && !file.type.startsWith('image/')) {
        setBandSaid(PHOTO_NOT_IMAGE);
        return;
      }
      setBandSaid(more ? PHOTO_ONE_AT_A_TIME : null);
      setAdded(null);
      setAddSaid(null);
      setPreparing(true);
      const turn = ++chosen.current;
      const now = (d.now ?? (() => new Date()))();
      const made = await d.codec().then(
        (codec) => photoCopies(file, codec, d.toDataUrl, now),
        // The code that opens a photo didn't arrive (no connection).
        () => ({ ok: false as const, said: PHOTO_NOT_SENT }),
      );
      if (gone.current || chosen.current !== turn) return;
      setPreparing(false);
      if (!made.ok) {
        setBandSaid(made.said);
        return;
      }
      setCopies(made.copies);
      setPreview(urlOf(made.copies.card));
      setKeep(true);
      readOpen.current = false;
      if (!d.aiOn) {
        toReview(reviewOf(typeIn(d.types, typeId), null), null);
        return;
      }
      await read(made.copies, typeId);
    },
    [read, toReview, typeId, depsRef],
  );

  /** Try Again, Retry: the same photo read again (a new read). */
  const retry = useCallback(() => {
    if (copies) void read(copies, typeId);
  }, [copies, read, typeId]);

  /** Fill In Myself: stops waiting; the review opens empty, the photo kept. The read still counts. */
  const fillIn = useCallback(() => {
    reading.current?.abort();
    reading.current = null;
    toReview(reviewOf(type, null), null);
  }, [toReview, type]);

  /** Change Photo, Retake, Choose Another: back to capture, the photo dropped. */
  const changePhoto = useCallback(() => {
    reading.current?.abort();
    reading.current = null;
    chosen.current += 1;
    setPreparing(false);
    setCopies(null);
    setPreview(null);
    setReview(null);
    setCallout(null);
    setAddSaid(null);
    setStep('capture');
  }, []);

  const pickType = useCallback(
    (id: string) => {
      setTypeId(id);
      setAddSaid(null);
      const next = typeIn(depsRef.current.types, id);
      setReview((r) => (r ? switchType(r, next) : r));
    },
    [depsRef],
  );

  const toggle = useCallback((key: string) => setReview((r) => (r ? toggleRow(r, key) : r)), []);
  // A change answers what the last press said: its words go.
  const change = useCallback((key: string, value: unknown) => {
    setAddSaid(null);
    setReview((r) => (r ? changeRow(r, key, value) : r));
  }, []);
  const mark = useCallback((key: string, wrong: boolean) => {
    setAddSaid(null);
    setReview((r) => (r ? markRow(r, key, wrong) : r));
  }, []);

  /** Add Card (`open`: Add and Open). Answers the new card's id, or null when it wasn't added (said). */
  const add = useCallback(
    async (open: boolean): Promise<string | null> => {
      const d = depsRef.current;
      if (!review || adding || addingNow.current || !reviewTitle(review)) return null;
      // A value typed that its field doesn't take: the card would be added without it.
      const problem = reviewProblem(review);
      if (problem) {
        setAddSaid(problem);
        return null;
      }
      const keeping = keep && home.kind !== 'none' && !!copies;
      if (keeping && !d.online()) {
        setAddSaid(PHOTO_OFFLINE_ADD);
        return null;
      }
      addingNow.current = true;
      setAdding(true);
      setAddSaid(null);
      let made: Awaited<ReturnType<typeof addCardFromPhoto>>;
      try {
        made = await addCardFromPhoto(
          review,
          { home, keep: keeping, card: copies?.card ?? null },
          { open, after: run[run.length - 1]?.id ?? null },
          d.add,
        );
      } finally {
        addingNow.current = false;
        setAdding(false);
      }
      if (!made.ok) {
        setAddSaid(made.said);
        return null;
      }
      track('Plan', 'Created', 'CardFromPhoto');
      if (reviewCleared(review)) track('Plan', 'Cleared', 'CardFromPhotoSuggestion');
      readOpen.current = false;
      const title = reviewTitle(review);
      setRun((was) => [...was, { id: made.id, title, thumb: preview ?? '' }]);
      setAdded(`Added “${title}” to ${d.columnName}.`);
      setCopies(null);
      setPreview(null);
      setReview(null);
      setCallout(null);
      setStep('next');
      return made.id;
    },
    [review, adding, keep, home, copies, preview, run, depsRef],
  );

  /** The dialog closes: a read whose photo became no card is counted. */
  const close = useCallback(() => {
    reading.current?.abort();
    chosen.current += 1;
    if (readOpen.current) track('Plan', 'Closed', 'CardFromPhoto');
    readOpen.current = false;
  }, []);

  return {
    step,
    type,
    typeId,
    home,
    preview,
    preparing,
    bandSaid,
    review,
    callout,
    provider,
    keyFailure,
    slow,
    keep,
    setKeep,
    adding,
    addSaid,
    run,
    added,
    choose,
    retry,
    fillIn,
    changePhoto,
    pickType,
    toggle,
    change,
    mark,
    add,
    close,
  };
}

export type PhotoRun = ReturnType<typeof useCardPhotoRun>;

// A failed read in the review's callout, each in its fixed words (spec "When no AI is available", "Refusals").
function calloutOf(error: unknown, d: Pick<PhotoRunDeps, 'takeCredits' | 'online'>): PhotoCallout {
  if (error instanceof DraftRefusal) {
    switch (error.code) {
      case 'ask_built_in_limit':
        return { kind: 'limit', text: error.message };
      case 'ai_credits_used':
      case 'ask_by_others_limit':
        return d.takeCredits(error) ? { kind: 'credits' } : { kind: 'limit', text: error.message };
      case 'ai_key_failed':
        return { kind: 'key', text: error.message };
      case 'card_photo_unavailable':
        return error.message === CARD_PHOTO_WORDS.notSetUp
          ? { kind: 'unavailable', text: PHOTO_NOT_SET_UP }
          : { kind: 'failed', text: error.message };
      default:
        return { kind: 'failed', text: error.message };
    }
  }
  if (!d.online()) return { kind: 'offline', text: PHOTO_OFFLINE };
  return { kind: 'failed', text: PHOTO_NOT_SENT };
}
