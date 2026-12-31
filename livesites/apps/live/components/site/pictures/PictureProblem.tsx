'use client';
// Why a picture was not taken (docs/specs/040-publishing/publishing.md "Site Pictures"): too small, with its size, what is
// needed and what to do; or a refused or failed upload in its own words. What was there is kept.
import { PICTURE_NEEDS, type SitePictureKind } from '@livesites/design/site';
import { Callout } from '@liveworkspace/ui/callout';
import type { PictureIntake, PictureTarget } from './usePictureIntake';

const A: Readonly<Record<SitePictureKind, string>> = {
  favicon: 'A favicon',
  social: 'A social picture',
};

export function PictureProblem({
  kind,
  intake,
  onChooseAnother,
}: {
  kind: SitePictureKind;
  intake: PictureIntake;
  /** Absent where the button that chooses one is right under the notice. */
  onChooseAnother?: (target: PictureTarget) => void;
}) {
  const { tooSmall, error } = intake;
  if (tooSmall) {
    const { min } = PICTURE_NEEDS[kind];
    return (
      <Callout
        tone="warning"
        size="md"
        role="alert"
        title={`${tooSmall.name} is too small`}
        action={
          onChooseAnother
            ? { label: 'Choose Another', onSelect: () => onChooseAnother(tooSmall.target) }
            : undefined
        }
      >
        It is {tooSmall.width} by {tooSmall.height}. {A[kind]} needs {min.width} by {min.height} or
        more, or it blurs. Yours hasn’t changed.
      </Callout>
    );
  }
  if (!error) return null;
  return (
    <Callout tone="error" size="md" role="alert">
      {error}
    </Callout>
  );
}
