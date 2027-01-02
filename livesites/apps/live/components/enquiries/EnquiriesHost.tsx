'use client';
// Where Enquiries lives in the editor (docs/specs/040-publishing/enquiries.md "Enquiries, the window"): mounted once
// beside the Publish panel's host, it draws the window while it is open, loaded as it first opens, and opens it on
// arrival from an email's link (`?enquiries=unsent`).
import { useEffect, useRef } from 'react';
import { lazyPanel } from '@liveworkspace/ui/lazy-panel';
import { ENQUIRY_FILTERS, type EnquiryFilter } from '@livesites/api-schema/enquiries';
import {
  closeEnquiries,
  openEnquiries,
  useEnquiriesOpen,
  useEnquiriesWho,
} from './enquiries-store';

export const EnquiriesWindow = lazyPanel('EnquiriesWindow', () =>
  import('./EnquiriesWindow').then((m) => m.EnquiriesWindow),
);

/** The query an email's link opens the window with. */
export const ENQUIRIES_PARAM = 'enquiries';

export function EnquiriesHost() {
  const open = useEnquiriesOpen();
  const who = useEnquiriesWho();
  // Kept across the effect's two runs in development: the ask is gone from the address after the first.
  const asked = useRef<string | null>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    asked.current ??= url.searchParams.get(ENQUIRIES_PARAM);
    if (asked.current !== null) {
      // The ask is dropped, so a refresh doesn't open it again.
      url.searchParams.delete(ENQUIRIES_PARAM);
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      openEnquiries(
        (ENQUIRY_FILTERS as readonly string[]).includes(asked.current)
          ? { filter: asked.current as EnquiryFilter }
          : {},
      );
    }
    return () => closeEnquiries();
  }, []);
  return open && who ? <EnquiriesWindow who={who} start={open} onClose={closeEnquiries} /> : null;
}
