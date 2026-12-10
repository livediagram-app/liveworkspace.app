// The one ask to open Describe from outside Contents (docs/specs/007-editor/describe-a-document.md "Where it starts";
// describe-a-page.md "A guest"): a start tile's, made as its blank page lands, or a guest's sign-in coming back
// (`?describe=page|document&describePage=<id>`), read from the address once and taken out of it so a refresh does
// not open it again; or another app's Send To (`#send=<outline>`, liveworkspace/docs/specs/004-index/send-to.md), read
// and taken out the same way. DescribeRequestHost takes it and draws the dialog. A tiny store, so the start (which
// unmounts as its page lands) and the host never meet.
import { useSyncExternalStore } from 'react';
import type { PageKind } from '@livedocuments/document';
import {
  readDocumentSendFragment,
  withoutDocumentSend,
  type DocumentSendKind,
} from '@liveworkspace/index-client';

export type DescribeScope = 'page' | 'document';
// `kind`: a start tile's or a send's, whose blank page of that kind is landing; the ask waits for it.
// `prompt` and `auto`: a send's words, and the dialog runs Make Outline then Build without a press.
export type DescribeAsk = {
  scope: DescribeScope;
  pageId?: string;
  kind?: PageKind;
  prompt?: string;
  auto?: boolean;
};

// The page a send's document holds: a deck's slide, an infographic's own.
const SEND_PAGE_KIND: Record<DocumentSendKind, PageKind> = {
  slides: 'slide',
  infographic: 'infographic',
};

export const DESCRIBE_PARAM = 'describe';
export const DESCRIBE_PAGE_PARAM = 'describePage';

let pending: DescribeAsk | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

/** Asks for the dialog on the scope. */
export function requestDescribe(ask: DescribeAsk): void {
  pending = ask;
  tell();
}

/** The ask, once: whoever takes it clears it. */
export function takeDescribeRequest(): DescribeAsk | null {
  const ask = pending;
  if (ask) {
    pending = null;
    tell();
  }
  return ask;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The ask waiting, re-rendering when one arrives. */
export const useDescribeRequest = (): DescribeAsk | null =>
  useSyncExternalStore(
    subscribe,
    () => pending,
    () => null,
  );

/** The ask in an address (a sign-in's return), or null. */
export function describeAskIn(search: string): DescribeAsk | null {
  const params = new URLSearchParams(search);
  const scope = params.get(DESCRIBE_PARAM);
  if (scope !== 'page' && scope !== 'document') return null;
  const pageId = params.get(DESCRIBE_PAGE_PARAM);
  return pageId ? { scope, pageId } : { scope };
}

/** The address without the ask. */
export function withoutDescribeAsk(href: string): string {
  const url = new URL(href);
  url.searchParams.delete(DESCRIBE_PARAM);
  url.searchParams.delete(DESCRIBE_PAGE_PARAM);
  return url.toString();
}

/** Where a guest signs in: back to this very address (its share code and tab kept), the dialog asked open over the
 *  page here. `signIn`: the app's sign-in address for a path to come back to. */
export function describeSignInHref(
  location: Pick<Location, 'pathname' | 'search' | 'hash'>,
  ask: DescribeAsk,
  signIn: (returnTo: string) => string,
): string {
  const search = new URLSearchParams(location.search);
  search.set(DESCRIBE_PARAM, ask.scope);
  if (ask.pageId) search.set(DESCRIBE_PAGE_PARAM, ask.pageId);
  else search.delete(DESCRIBE_PAGE_PARAM);
  return signIn(`${location.pathname}?${search.toString()}${location.hash}`);
}

/** A send's ask in an address's fragment (describe-a-document.md "Another app's Send To"), or null. */
export function sendAskIn(hash: string): DescribeAsk | null {
  const send = readDocumentSendFragment(hash);
  if (!send) return null;
  return { scope: 'document', kind: SEND_PAGE_KIND[send.kind], prompt: send.prompt, auto: true };
}

/** Reads the address's ask, once, into the store, and takes it out of the address. */
export function adoptDescribeAskFromAddress(): void {
  // A send's fragment goes whether or not it reads, so a refresh never asks again.
  const ask = sendAskIn(window.location.hash) ?? describeAskIn(window.location.search);
  const cleaned = withoutDocumentSend(window.location.href);
  // null, not history.state: Next copies its own state across, and skips a change handed its own back.
  if (ask) window.history.replaceState(null, '', withoutDescribeAsk(cleaned));
  else if (cleaned !== window.location.href) window.history.replaceState(null, '', cleaned);
  if (ask) requestDescribe(ask);
}

/** For tests: nothing waiting. */
export function resetDescribeRequestForTests(): void {
  pending = null;
  listeners.clear();
}
