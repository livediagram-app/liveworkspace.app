'use client';

// The deleted state (@liveworkspace/workbench/components/chrome/TrashedCard), in this product's word:
// "This site was deleted". Only the noun is this editor's; the card is the workbench's.
import {
  TrashedCard,
  type TrashedCardProps,
  type TrashedFile,
} from '@liveworkspace/workbench/components/chrome/TrashedCard';

// A site in the Trash, as the index says: when it went, and why.
export type TrashedSite = TrashedFile;

export function SiteTrashedCard(props: Omit<TrashedCardProps, 'noun'>) {
  return <TrashedCard noun="site" {...props} />;
}
