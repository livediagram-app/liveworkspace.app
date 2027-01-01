'use client';

// The page behind New Person's form: the one being made, in the real frame, as their name, photo and style are chosen
// (livepeople/docs/specs/007-editor/screens.md "New Person").
import type { PersonDetails } from '@livepeople/people';
import { PersonAutomations } from '@/components/automations/PersonAutomations';
import { today } from '@/lib/person/dates';
import type { Who } from '@/lib/person/client';
import { draftPhoto } from '@/lib/person/photo';
import { useEffect, useState } from 'react';
import { PersonProvider, type PersonPage } from '../person/context';
import { TimelineView } from '../person/TimelineView';
import { PersonShell } from '../shell/PersonShell';

const NOTHING = () => {};

/** The picked photo, once it has been read. */
function usePicked(photo: File | null): string | null {
  const [read, setRead] = useState<{ of: File; url: string } | null>(null);
  useEffect(() => {
    if (!photo) return;
    let live = true;
    void draftPhoto(photo).then(
      (url) => live && setRead({ of: photo, url }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [photo]);
  return read && read.of === photo ? read.url : null;
}

export function Behind({
  id,
  name,
  details,
  photo,
  who,
  teamId,
  offline,
}: {
  id: string;
  name: string;
  details: PersonDetails;
  photo: File | null;
  who: Who;
  teamId: string | null;
  offline: boolean;
}) {
  const picked = usePicked(photo);
  const value: PersonPage = {
    person: {
      version: 1,
      id,
      name: name.trim() || 'New Person',
      ownerId: who.id,
      teamId,
      // From today, or the preview would be half a century overdue.
      createdAt: Date.parse(today()),
      savedAt: 0,
      details: { ...details, photo: picked },
      records: [],
      reviews: [],
      reminders: [],
      files: [],
      level: 'owner',
    },
    as: { who },
    offline,
    draft: true,
    today: today(),
    view: 'timeline',
    setView: NOTHING,
    reviewId: null,
    openReview: NOTHING,
    over: null,
    open: NOTHING,
    members: [],
    act: () => Promise.resolve({ ok: false, status: 0, body: {} }),
    change: () => Promise.resolve(null),
  };
  return (
    <div inert aria-hidden data-person-colour={details.style.colour} className="isolate">
      <PersonProvider value={value}>
        <PersonAutomations>
          <PersonShell>
            <TimelineView />
          </PersonShell>
        </PersonAutomations>
      </PersonProvider>
    </div>
  );
}
