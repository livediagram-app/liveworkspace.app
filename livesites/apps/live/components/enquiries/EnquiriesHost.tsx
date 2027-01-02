'use client';
// Where Enquiries lives in the editor (docs/specs/040-publishing/enquiries.md "Enquiries, the window"): mounted once
// beside the Publish panel's host, it draws the window while it is open, loaded as it first opens, and opens it on
// arrival from an email's link (`?enquiries=unsent`).
import { useEffect, useState } from 'react';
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
  // Read as it mounts and kept: React runs the effect below twice in development, and the ask is gone
  // from the address after the first.
  const [asked] = useState(() =>
    typeof window === 'undefined'
      ? null
      : new URL(window.location.href).searchParams.get(ENQUIRIES_PARAM),
  );
  useEffect(() => {
    if (asked !== null) {
      // The ask is dropped, so a refresh doesn't open it again.
      const url = new URL(window.location.href);
      url.searchParams.delete(ENQUIRIES_PARAM);
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      openEnquiries(
        (ENQUIRY_FILTERS as readonly string[]).includes(asked)
          ? { filter: asked as EnquiryFilter }
          : {},
      );
    }
    return () => closeEnquiries();
  }, [asked]);
  return open && who ? <EnquiriesWindow who={who} start={open} onClose={closeEnquiries} /> : null;
}
