// Describe a Document's hero art (docs/specs/007-editor/describe-a-document.md "The dialog"): the Describe with AI
// family's drawing (@liveworkspace/ui/dialog-hero-art/describe-rule), ending on a fan of three pages where Describe
// a Page's ends on one: the person's words turning into a whole document.
import {
  DESCRIBE_INK as INK,
  DESCRIBE_PLATE as PLATE,
  describeHeroArt,
} from '@liveworkspace/ui/dialog-hero-art/describe-rule';

const FAN = (
  <>
    <rect x="63" y="3" width="30" height="21" rx="3.5" {...PLATE} transform="rotate(8 78 13.5)" />
    <rect x="59" y="7" width="30" height="21" rx="3.5" {...PLATE} transform="rotate(3 74 17.5)" />
    <rect x="55" y="11" width="30" height="21" rx="3.5" {...PLATE} />
    <path d="M59.5 17h15" {...INK} />
    <path d="M59.5 23h10M59.5 27.5h7" {...INK} stroke="var(--hero-line)" strokeWidth="1.5" />
    <rect x="73" y="21" width="8.5" height="7.5" rx="1.8" fill="var(--hero-wash)" />
  </>
);

export const describeDocumentHeroArt = describeHeroArt('describe-document', FAN);
