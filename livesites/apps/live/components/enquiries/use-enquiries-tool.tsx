'use client';
// Enquiries in the Tools menu, beside Automations (docs/specs/040-publishing/enquiries.md "Enquiries, the window"):
// only for who may read them. Light: the window's code loads as it is opened.
import { lucideGlyph } from '@livesites/ui';
import { lucideInbox } from '@liveworkspace/icons/lucide';
import type { ChromeToolsItem } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import { openEnquiries, useEnquiriesWho } from './enquiries-store';

const Inbox = lucideGlyph(lucideInbox, 16);

export function useEnquiriesToolsItem(): ChromeToolsItem | null {
  return useEnquiriesWho()
    ? {
        id: 'enquiries',
        group: 'automate',
        // The ellipsis: it opens its own window, outside Tools.
        label: 'Enquiries…',
        description: 'What visitors sent with this site’s forms.',
        icon: <Inbox />,
        onSelect: () => openEnquiries(),
      }
    : null;
}
