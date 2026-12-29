'use client';
// Start a Site's From a livedesign Wireframe (docs/specs/030-site/site-ai.md "From a livedesign Wireframe"), over the
// start: one of the person's livedesign designs, then the wireframe page that becomes the home page (WireframeStart).
// Make the Site reads that page and converts it; Cancel goes back to the start as it was.
import { useState } from 'react';
import { DialogFooter } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { Button } from '@livesites/ui';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { startSiteHeroArt } from './StartSiteHeroArt';
import { WireframeStart, type WireframeChoice } from './WireframeStart';

const TITLE_ID = 'wireframe-site-title';

export function WireframeSiteDialog({
  ownerId,
  busy,
  error,
  onMake,
  onCancel,
}: {
  ownerId: string | null;
  busy: boolean;
  error: string | null;
  onMake: (choice: WireframeChoice) => void;
  onCancel: () => void;
}) {
  const [wire, setWire] = useState<WireframeChoice>({ design: null, pageId: null });
  const ready = !!ownerId && !!wire.design && !!wire.pageId;
  return (
    <Dialog open onClose={onCancel} titleId={TITLE_ID} size="2xl" phoneSheet>
      <HeroDialogHeader
        art={startSiteHeroArt}
        titleId={TITLE_ID}
        title="From a livedesign Wireframe"
        subtitle="Turn one of your wireframe pages into a first home page."
        help={<HelpArticleLink article="templates" variant="header" />}
        onClose={onCancel}
        underHandle
      />
      <div className="min-h-0 overflow-y-auto px-6 py-5 max-sm:px-4" data-start-wireframe="">
        <WireframeStart ownerId={ownerId} value={wire} onChange={setWire} />
        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          size="sm"
          busy={busy}
          disabled={!ready && !busy}
          onClick={() => {
            if (ready && !busy) onMake(wire);
          }}
        >
          {busy ? 'Reading the Wireframe' : 'Make the Site'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
