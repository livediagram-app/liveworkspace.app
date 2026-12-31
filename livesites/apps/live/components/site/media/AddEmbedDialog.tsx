'use client';
// Add an Embed (docs/specs/030-site/video-and-embeds.md "In the editor"): a website by its address, with whether it can
// run inside the page, or one of the person's own files from the platform's Embed File window. A pasted link to one of
// our own files is read as that file. A file becomes public here, said plainly before it does.
import dynamic from 'next/dynamic';
import { useId, useState } from 'react';
import { Button } from '@livesites/ui';
import { isEmbedApp, type NodeProps, type Site } from '@livesites/design/site';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import {
  choiceOf,
  type LiveEmbedChoice,
} from '@liveworkspace/workbench/components/live-embed/choose-live-embed';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { INPUT } from '../design/fields';
import { addEmbedHeroArt } from './MediaHeroArt';
import { FoundRow, FoundWords, Still } from './FoundRow';
import { useFoundMedia } from './useFoundMedia';
import { embedOfFile, shareErrorWords, withPage } from './media-edits';

const LiveEmbedPicker = dynamic(
  () =>
    import('@liveworkspace/workbench/components/live-embed/LiveEmbedPicker').then(
      (m) => m.LiveEmbedPicker,
    ),
  { ssr: false },
);

/** Read whole in the window's two-line header on a phone. */
export const FILE_LINE = 'Publishing lets every visitor see it, for looking only.';

export function AddEmbedDialog({
  ownerId,
  siteId,
  site,
  props,
  choosing = false,
  onAdd,
  onClose,
}: {
  ownerId: string | null;
  siteId: string | null;
  /** The site as it stands, whose link on a file is used again. */
  site?: Site | null;
  props: NodeProps;
  /** Opened straight on the person's files (Replace on a file). */
  choosing?: boolean;
  onAdd: (patch: NodeProps) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const fieldId = useId();
  const [url, setUrl] = useState('');
  const [picking, setPicking] = useState(choosing);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const read = useFoundMedia(ownerId, url);
  const found = read.state === 'found' ? read.found : null;
  const file = found?.kind === 'file' ? found : null;
  const page = found?.kind === 'website' || found?.kind === 'card' ? found : null;
  const refuses = page && (page.kind === 'card' || page.refuses);

  const addFile = async (choose: () => Promise<LiveEmbedChoice>) => {
    if (!siteId || busy) return;
    setBusy(true);
    setFailed(null);
    try {
      onAdd({
        media: 'embed',
        embed: await embedOfFile(await choose(), siteId, indexClient, site),
      });
    } catch (error) {
      setFailed(shareErrorWords(error));
      setBusy(false);
    }
  };
  const addFound = () => {
    if (page) onAdd(withPage(props, page));
    else if (file)
      void addFile(async () => {
        const { item } = file.code
          ? await indexClient.resolveShare(file.code)
          : await indexClient.getItem(file.itemId!);
        if (!isEmbedApp(item.app)) throw new Error('not an embed app');
        const dark = document.documentElement.classList.contains('dark');
        return choiceOf(item, dark ? 'dark' : 'light');
      });
  };

  if (picking)
    return (
      <LiveEmbedPicker
        client={indexClient}
        hostId={siteId ?? ''}
        connectedIds={[]}
        subtitle={FILE_LINE}
        onChoose={(choice) => {
          setPicking(false);
          void addFile(async () => choice);
        }}
        // Choosing closes it too: only a close with nothing chosen comes back here.
        onClose={() => {
          setPicking(false);
          if (choosing && !busy) setFailed(null);
        }}
      />
    );
  return (
    <Dialog open onClose={onClose} titleId={titleId} size="md">
      <HeroDialogHeader
        art={addEmbedHeroArt}
        titleId={titleId}
        title="Add an Embed"
        subtitle="Paste a website’s address, or a link to one of your files."
        help={<HelpArticleLink article="videosAndEmbeds" variant="header" />}
        onClose={onClose}
      />
      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          addFound();
        }}
      >
        <input
          id={fieldId}
          aria-label="Address or file link"
          type="url"
          inputMode="url"
          autoFocus
          autoComplete="off"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setFailed(null);
          }}
          placeholder="https://"
          className={`${INPUT} h-10`}
        />
        <FoundRow is={read}>
          {page ? (
            <>
              <Still src={page.page.poster} />
              <FoundWords
                name={page.page.title ?? page.domain}
                line={
                  page.kind === 'card'
                    ? `${page.domain} opens in a tab of its own, so it gets a link card.`
                    : refuses
                      ? `${page.domain} doesn't let other sites show it. Add a link card instead.`
                      : `${page.domain} works inside your page. It may set its own cookies when it opens.`
                }
              />
            </>
          ) : file ? (
            <FoundWords name={`A file from ${file.app}`} line={FILE_LINE} />
          ) : null}
        </FoundRow>
        {failed ? (
          <p role="alert" className="text-[13px] text-red-700 dark:text-red-300">
            {failed}
          </p>
        ) : null}
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          or
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        </div>
        <Button
          variant="secondary"
          className="w-full"
          disabled={busy || !siteId}
          onClick={() => setPicking(true)}
        >
          Choose One of My Files
        </Button>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || (!page && !file)}>
            {busy ? 'Adding' : refuses ? 'Add Link Card' : 'Add Embed'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
