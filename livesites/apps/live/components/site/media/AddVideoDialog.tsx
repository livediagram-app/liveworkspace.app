'use client';
// Add a Video (docs/specs/030-site/video-and-embeds.md "In the editor"): a link from YouTube or Vimeo, or to an MP4 or
// WebM file, and what was found of it before it goes on the page. Anything else is refused in plain words.
import { useId, useState } from 'react';
import { Button } from '@livesites/ui';
import { clock, type NodeProps } from '@livesites/design/site';
import { VIDEO_REFUSED } from '@livesites/design/site';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { INPUT } from '../design/fields';
import { addVideoHeroArt } from './MediaHeroArt';
import { FoundRow, FoundWords, Still } from './FoundRow';
import { useFoundMedia, type FoundState } from './useFoundMedia';
import { withVideo } from './media-edits';

const FROM = { youtube: 'YouTube', vimeo: 'Vimeo', file: 'Video file' } as const;

export function AddVideoDialog({
  ownerId,
  props,
  onAdd,
  onClose,
}: {
  ownerId: string | null;
  props: NodeProps;
  onAdd: (patch: NodeProps) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const fieldId = useId();
  const [url, setUrl] = useState('');
  const read = useFoundMedia(ownerId, url);
  const video = read.state === 'found' && read.found.kind === 'video' ? read.found : null;
  const shown: FoundState =
    read.state === 'found' && !video ? { state: 'refused', words: VIDEO_REFUSED } : read;
  const ready = !!video && !video.gone;
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md">
      <HeroDialogHeader
        art={addVideoHeroArt}
        titleId={titleId}
        title="Add a Video"
        subtitle="Paste a link from YouTube or Vimeo, or to an MP4 or WebM file."
        help={<HelpArticleLink article="videosAndEmbeds" variant="header" />}
        onClose={onClose}
      />
      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onAdd(withVideo(props, video));
        }}
      >
        <input
          id={fieldId}
          aria-label="Video link"
          type="url"
          inputMode="url"
          autoFocus
          autoComplete="off"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://"
          className={`${INPUT} h-10`}
        />
        <FoundRow is={shown}>
          {video ? (
            <>
              <Still src={video.video.poster} video />
              <FoundWords
                name={video.gone ? "This video isn't available" : (video.video.title ?? 'Video')}
                line={
                  video.gone
                    ? 'It may have been removed or made private.'
                    : [FROM[video.provider], video.video.length ? clock(video.video.length) : null]
                        .filter(Boolean)
                        .join(' · ')
                }
              />
            </>
          ) : null}
        </FoundRow>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!ready}>
            Add Video
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
