'use client';
// What one picked part becomes while the change is up (docs/specs/040-publishing/timed-changes.md "Picking a part"):
// its words, its link or its picture, whichever it has, with what it is now beside them. Each is changed or left as
// it is on its own.
import { useId, useState } from 'react';
import dynamic from 'next/dynamic';
import { Button, TextArea, TextInput } from '@liveworkspace/ui';
import type { ChangePart } from '@livesites/design/automations';
import {
  readPart,
  readWords,
  SITE_LIMITS,
  type PartPicture,
  type PickedPart,
  type Site,
} from '@livesites/design/site';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { LinkField } from '../site/design/LinkField';
import { sitePictureAddress } from '../site/pictures/site-pictures';
import { ShortcutSwitch } from '../shortcuts/ShortcutCard';

const ImagePicker = dynamic(
  () => import('@/components/panels/ImagePicker').then((m) => m.ImagePicker),
  { ssr: false },
);

export const LABEL = 'text-xs font-medium text-slate-700 dark:text-slate-200';
export const HINT = 'text-xs text-pretty text-slate-600 dark:text-slate-300';

export function PartFields({
  site,
  part,
  fields,
  onChange,
}: {
  site: Site;
  part: ChangePart;
  fields: PickedPart['fields'];
  onChange: (next: ChangePart) => void;
}) {
  const ctx = useOptionalEditorContext();
  const wordsId = useId();
  const altId = useId();
  const [picking, setPicking] = useState(false);
  const at = { sectionId: part.section, nodeId: part.node };
  const now = (field: 'text' | 'link' | 'picture') => readPart(site, { ...at, field });
  const ownerId = ctx?.selfParticipant?.id ?? null;
  const siteId = ctx?.siteId ?? null;
  const picture = now('picture') as PartPicture | undefined;
  const { link: _link, ...unlinked } = part;
  return (
    <div className="flex flex-col gap-3.5">
      {fields.includes('text') ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={wordsId} className={LABEL}>
            Words
          </label>
          <TextArea
            id={wordsId}
            rows={2}
            maxLength={SITE_LIMITS.textLength}
            value={part.text ?? readWords(site, at)}
            onChange={(e) => onChange({ ...part, text: e.target.value })}
          />
          <p className={HINT}>Now: {readWords(site, at) || 'Nothing'}</p>
        </div>
      ) : null}
      {fields.includes('link') ? (
        <div className="flex flex-col gap-2">
          <ShortcutSwitch
            label="Change Where It Goes Too"
            checked={part.link !== undefined}
            onChange={(on) => onChange(on ? { ...part, link: null } : unlinked)}
          />
          {part.link !== undefined ? (
            <LinkField
              site={site}
              value={part.link ?? undefined}
              onChange={(link) => onChange({ ...part, link: link ?? null })}
            />
          ) : null}
        </div>
      ) : null}
      {fields.includes('picture') ? (
        <div className="flex flex-col gap-2">
          <span className={LABEL}>Picture</span>
          <div className="flex items-center gap-3">
            <Button size="sm" variant="secondary" onClick={() => setPicking(true)}>
              {part.picture?.src ? 'Choose Another' : 'Choose a Picture'}
            </Button>
            <span className={HINT}>
              {part.picture?.src ? 'A new picture is chosen.' : 'Pick what shows in its place.'}
            </span>
          </div>
          <label htmlFor={altId} className={LABEL}>
            What It Shows
          </label>
          <TextInput
            id={altId}
            compact
            maxLength={SITE_LIMITS.descriptionLength}
            value={part.picture?.alt ?? picture?.alt ?? ''}
            placeholder="For people who can’t see it"
            onChange={(e) =>
              onChange({
                ...part,
                picture: { src: part.picture?.src ?? picture?.src ?? '', alt: e.target.value },
              })
            }
          />
          {picking && ownerId && siteId ? (
            <ImagePicker
              ownerId={ownerId}
              siteId={siteId}
              uploadOnly={!!ctx?.workbenchMode}
              forElementId={null}
              onSelect={(image) => {
                setPicking(false);
                onChange({
                  ...part,
                  picture: {
                    src: sitePictureAddress(image.id, siteId),
                    alt: part.picture?.alt ?? picture?.alt ?? '',
                  },
                });
              }}
              onClose={() => setPicking(false)}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
