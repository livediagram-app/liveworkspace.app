'use client';

// The universal search panel's Ask AI mode (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): the state
// every panel shares, its keys and what its field says. The panel keeps its own field, results and highlight; it hands
// its keys here first, draws the row and the chip (SearchAskParts.tsx), and in Ask AI draws the answer
// (SearchAskAnswer.tsx, loaded on the first switch) in its results' place. Nothing is sent as the words change: only
// Tab, the row, the toggle, or Enter in Ask AI asks.
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { ASK_NOT_SET_UP } from '../wire';
import type { SearchAskDoor, SearchAskFound } from './find';

export type SearchAskMode = 'search' | 'ask';

/** One question from Search: asked (gathering what to look through, then the answer streaming), done, or failed. */
export type SearchAskTurn = {
  question: string;
  status: 'asking' | 'done' | 'failed';
  /** What has arrived of the answer; the whole answer once done. */
  text: string;
  found: readonly SearchAskFound[];
  /** Which AI answered. */
  by: string | null;
  /** A failure's fixed words. */
  message: string;
};

/** What the panel hands its field: its own words for search mode. */
export type SearchAskFieldBase = {
  label: string;
  placeholder: string;
  controls: string;
  expanded: boolean;
  activeDescendant: string | undefined;
};

export type SearchAskFieldProps = {
  'aria-label': string;
  placeholder: string;
  'aria-controls': string;
  'aria-expanded': boolean;
  'aria-activedescendant': string | undefined;
  enterKeyHint: 'search' | 'send';
};

export type SearchAsk = {
  /** The panel has an Ask AI mode (a door was handed). */
  on: boolean;
  mode: SearchAskMode;
  /** The trimmed words in the field. */
  words: string;
  /** Why no AI answers here; null when one does. */
  unavailable: string | null;
  /** The Ask AI row shows (search mode, words typed), and whether it holds the highlight. */
  rowShown: boolean;
  rowLit: boolean;
  rowId: string;
  /** Ask AI's finds list, and each find's option id. */
  listId: string;
  optionId: (index: number) => string;
  turn: SearchAskTurn | null;
  /** The highlighted find. */
  active: number;
  /** What a screen reader is told as the mode changes and an answer ends. */
  announcement: string;
  /** The field's words now are not the last question's (or it failed): Enter asks them. */
  fresh: boolean;
  /** Hands a key to the mode first; true when it took it (the panel then does nothing more with it). `atTop`: the
   *  panel's highlight is on its first result. */
  keyDown: (e: KeyboardEvent<HTMLElement>, atTop: boolean) => boolean;
  /** Ask the words (the row, the toggle). */
  ask: () => void;
  /** The touch screen's toggle: to Ask AI (asking any words typed), or back to search. */
  toggle: () => void;
  /** Point the highlight at the row (a pointer over it) or off it. */
  lightRow: (on: boolean) => void;
  setActive: (index: number) => void;
  /** Open a find. */
  pick: (index: number) => void;
  /** Open in Ask, the option after a finished answer's finds, where the host has it (liveknowledge). */
  openInAsk: (() => void) | null;
  /** The field's attributes, from the panel's own for search mode. */
  field: (base: SearchAskFieldBase) => SearchAskFieldProps;
};

export const SEARCH_ASK_ANNOUNCE = {
  ask: 'Ask AI. Enter asks, Tab goes back to search.',
  search: 'Search.',
  done: (count: number) =>
    count === 0 ? 'Answer ready.' : `Answer ready, ${count} ${count === 1 ? 'find' : 'finds'}.`,
} as const;

export const SEARCH_ASK_PLACEHOLDER = 'Ask AI to find…';

/**
 * The Ask AI mode for a panel. `door` null, or the person has No AI on (ai-keys.md "No AI"): the panel has none (the
 * mode never shows, and one open goes back to search). `query` is the field's words; `count` how many results the
 * panel shows now.
 */
export function useSearchAsk(door: SearchAskDoor | null, query: string, count: number): SearchAsk {
  const words = query.trim();
  const aiEnabled = useAiEnabled();
  const [chosenMode, setMode] = useState<SearchAskMode>('search');
  const mode: SearchAskMode = door !== null && aiEnabled ? chosenMode : 'search';
  const [rowActive, setRowActive] = useState(false);
  const [turn, setTurn] = useState<SearchAskTurn | null>(null);
  const [active, setActive] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  // A server with no AI at all said so: the row says it too, for the rest of the panel's life.
  const [refused, setRefused] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);
  const id = useId();
  const rowId = `${id}-ask-row`;
  const listId = `${id}-ask-finds`;
  const optionId = (index: number) => `${id}-ask-${index}`;

  // New words put the highlight back on the first result, as the panel's own highlight goes.
  const [rowFor, setRowFor] = useState(words);
  if (rowFor !== words) {
    setRowFor(words);
    setRowActive(false);
  }

  const on = door !== null && aiEnabled;
  const unavailable = door ? (door.unavailable ?? refused) : null;
  const can = on && unavailable === null;
  const rowShown = on && mode === 'search' && words !== '';
  const rowLit = rowShown && (rowActive || count === 0);
  const found = turn?.status === 'done' ? turn.found : [];
  // A finished answer's options: its finds, then Open in Ask where the host carries the conversation on.
  const carryOn = turn?.status === 'done' && door?.openInAsk ? door.openInAsk : null;
  const options = found.length + (carryOn ? 1 : 0);
  const fresh = !turn || turn.question !== words || turn.status === 'failed';

  const toAsk = () => {
    setMode('ask');
    setRowActive(false);
    setAnnouncement(SEARCH_ASK_ANNOUNCE.ask);
  };
  const toSearch = () => {
    setMode('search');
    setAnnouncement(SEARCH_ASK_ANNOUNCE.search);
  };

  const ask = () => {
    if (!door || !can || words === '') return;
    toAsk();
    // The same words answered already: shown again, not asked again.
    if (!fresh && turn?.status === 'done') return;
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    const question = words;
    setActive(0);
    setTurn({ question, status: 'asking', text: '', found: [], by: null, message: '' });
    door
      .ask(question, {
        signal: controller.signal,
        onDelta: (piece) =>
          setTurn((now) =>
            now && now.question === question && now.status === 'asking'
              ? { ...now, text: now.text + piece }
              : now,
          ),
      })
      .then(
        (outcome) => {
          if (controller.signal.aborted) return;
          if (outcome.type === 'done') {
            setTurn({
              question,
              status: 'done',
              text: outcome.text,
              found: outcome.found,
              by: outcome.by,
              message: '',
            });
            setAnnouncement(SEARCH_ASK_ANNOUNCE.done(outcome.found.length));
            return;
          }
          if (outcome.message === ASK_NOT_SET_UP) setRefused(outcome.message);
          setTurn({
            question,
            status: 'failed',
            text: '',
            found: [],
            by: null,
            message: outcome.message,
          });
          setAnnouncement(outcome.message);
        },
        // Only an abort rejects: a newer question, or the panel closing.
        () => {},
      );
  };

  const pick = (index: number) => {
    if (carryOn && index === found.length) carryOn();
    else found[index]?.open();
  };

  const keyDown = (e: KeyboardEvent<HTMLElement>, atTop: boolean): boolean => {
    if (!on) return false;
    if (mode === 'search') {
      if (e.key === 'Tab') {
        // Shift Tab, an empty field or no AI here: the focus moves as it always did.
        if (e.shiftKey || words === '' || !can) return false;
        e.preventDefault();
        ask();
        return true;
      }
      if (!rowShown) return false;
      if (e.key === 'ArrowUp' && (rowActive || atTop || count === 0)) {
        e.preventDefault();
        setRowActive(true);
        return true;
      }
      if (e.key === 'ArrowDown' && rowLit) {
        e.preventDefault();
        if (count > 0) setRowActive(false);
        return true;
      }
      if (e.key === 'Enter' && rowLit) {
        e.preventDefault();
        ask();
        return true;
      }
      return false;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      toSearch();
      return true;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (fresh) ask();
      else pick(active);
      return true;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const last = options - 1;
      setActive(Math.max(0, Math.min(last, active + (e.key === 'ArrowDown' ? 1 : -1))));
      return true;
    }
    return false;
  };

  const toggle = () => {
    if (mode === 'ask') toSearch();
    else if (words !== '' && can) ask();
    else toAsk();
  };

  const field = (base: SearchAskFieldBase): SearchAskFieldProps =>
    mode === 'ask'
      ? {
          'aria-label': 'Ask AI',
          placeholder: SEARCH_ASK_PLACEHOLDER,
          'aria-controls': listId,
          'aria-expanded': options > 0,
          'aria-activedescendant': options > 0 ? optionId(active) : undefined,
          enterKeyHint: 'send',
        }
      : {
          'aria-label': base.label,
          placeholder: base.placeholder,
          'aria-controls': base.controls,
          'aria-expanded': base.expanded || rowShown,
          'aria-activedescendant': rowLit ? rowId : base.activeDescendant,
          enterKeyHint: 'search',
        };

  return {
    on,
    mode,
    words,
    unavailable,
    rowShown,
    rowLit,
    rowId,
    listId,
    optionId,
    turn,
    active,
    announcement,
    fresh,
    keyDown,
    ask,
    toggle,
    lightRow: setRowActive,
    setActive,
    pick,
    openInAsk: carryOn,
    field,
  };
}
