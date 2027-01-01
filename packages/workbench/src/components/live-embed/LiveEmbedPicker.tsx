'use client';

// Embed File (liveworkspace/docs/specs/004-index/live-embeds.md "Making one", Work Tracker 1375): the chooser
// (./LiveEmbedChooser) in its dialog, under its illustrated header; choosing closes it.
import { useId } from 'react';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { workbenchHelp } from '../primitives/WorkbenchHelp';
import { liveEmbedPickerHeroArt } from '@liveworkspace/ui/dialog-hero-art/live-embed-picker';
import { Dialog } from '../dialogs/Dialog';
import { liveEmbedWords } from './live-embed-words';
import { LiveEmbedChooser, type LiveEmbedChooserProps } from './LiveEmbedChooser';

export {
  embedConnects,
  LIVE_PICKER_CONNECTED_MAX,
  type LiveEmbedConnect,
} from './LiveEmbedChooser';

/** `subtitle`: the window's line where the embed isn't each reader's own access (a website's visitors). */
export function LiveEmbedPicker({
  subtitle,
  ...props
}: LiveEmbedChooserProps & { subtitle?: string }) {
  const titleId = useId();
  return (
    <Dialog open onClose={props.onClose} titleId={titleId} size="lg" className="max-h-[90vh]">
      <HeroDialogHeader
        art={liveEmbedPickerHeroArt}
        titleId={titleId}
        title={liveEmbedWords.title}
        subtitle={subtitle ?? liveEmbedWords.subtitle}
        help={workbenchHelp('embedFile')}
        onClose={props.onClose}
      />
      <LiveEmbedChooser {...props} />
    </Dialog>
  );
}
