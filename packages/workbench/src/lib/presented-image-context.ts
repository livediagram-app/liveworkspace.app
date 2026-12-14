// The image context a presented slide draws its images with (docs/specs/009-elements/images.md "Presenting"): a
// slide being presented is read, never changed, so its empty images show the face a Viewer sees, with no Select
// Image button and no crop. The same object back when nothing is presented, so the memoised element views keep it.
export function presentedImageContext<
  T extends { onOpenPicker?: unknown; onCommitImageCrop?: unknown },
>(context: T | undefined, presenting: boolean): T | undefined {
  if (!presenting || !context) return context;
  return { ...context, onOpenPicker: undefined, onCommitImageCrop: undefined };
}
