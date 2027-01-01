'use client';

// Someone's picture: the photo they were given, or their initials until they have one.
import { releaseShownUrl, shownUrl } from '@liveworkspace/workbench/lib/image-display';
import { UPLOAD_ACCEPT_ATTR } from '@liveworkspace/workbench/lib/upload-image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PersonStyle } from '@livepeople/people';
import type { AskAs } from '@/lib/person/client';
import { shownPhoto } from '@/lib/person/photo';
import { Portrait, Press } from './bits';
import { usePersonPage } from './context';
import * as Icon from './icons';

/** Undefined while it loads, null when there is none to show. */
function usePhoto(
  personId: string,
  photo: File | string | null,
  as: AskAs | null,
): string | null | undefined {
  const [shown, setShown] = useState<{ of: File | string; url: string | null } | null>(null);
  const reader = as?.who.id;
  const code = as?.shareCode;
  const password = as?.password;
  useEffect(() => {
    if (!photo) return;
    let live = true;
    let url: string | null = null;
    const who = { who: { id: reader ?? '', name: '' }, shareCode: code, password };
    const read =
      typeof photo === 'string' ? shownPhoto(personId, photo, who) : Promise.resolve(photo);
    void read
      .catch(() => null)
      .then((blob) => {
        if (!live) return;
        url = blob && shownUrl(blob);
        setShown({ of: photo, url });
      });
    return () => {
      live = false;
      if (url) releaseShownUrl(url);
    };
  }, [personId, photo, reader, code, password]);
  if (!photo) return null;
  return shown?.of === photo ? shown.url : undefined;
}

type Shown = { name: string; colour: PersonStyle['colour'] };
type Size = { size: number; ring?: number };

/** Theirs, on their own page and in the list beside it. */
export function PersonFace({
  id,
  photo,
  ...shown
}: { id: string; photo: string | null } & Shown & Size) {
  const { as } = usePersonPage();
  return <Portrait photo={usePhoto(id, photo, as)} {...shown} />;
}

/** Adding, changing or removing it. Nothing is uploaded until the form it is in is saved. */
export function PhotoField({
  id,
  name,
  colour,
  value,
  as,
  children,
  onChange,
}: {
  id: string;
  value: File | string | null;
  as: AskAs | null;
  /** Stands over the buttons, beside a larger picture. */
  children?: ReactNode;
  onChange: (photo: File | null) => void;
} & Shown) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div role="group" aria-label="Photo" className="flex items-center gap-5 max-sm:gap-4">
      <Portrait
        name={name}
        colour={colour}
        photo={usePhoto(id, value, as)}
        size={children ? 116 : 72}
        ring={0}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {children}
        <div className="flex flex-wrap gap-2">
          <Press look="plain" onClick={() => input.current?.click()}>
            <Icon.Import />
            {value ? 'Change Photo' : 'Upload Photo'}
          </Press>
          {value ? (
            <Press look="text" onClick={() => onChange(null)}>
              Remove Photo
            </Press>
          ) : null}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept={UPLOAD_ACCEPT_ATTR}
        aria-label="Photo"
        tabIndex={-1}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onChange(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
