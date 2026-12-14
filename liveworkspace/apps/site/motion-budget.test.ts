import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkMotionBudget, formatViolations } from '@liveworkspace/style-guards/motion-budget';

// The site's chrome keeps the motion budget (docs/specs/004-interface-design/motion.md).
// Its data-viz reveals and the home page's illustrations are paced as content and live only in the
// stylesheets listed here.
// The status page's live pulse and its strips settling are content too, and so is the welcome's stage
// (docs/specs/003-accounts/onboarding.md): its beams, glows and step changes; so are the Drive wait screens'
// flowing links and breathing rings (005-drive/drive.md "The wait screens").
const CONTENT_STYLESHEETS = [
  'app/telemetry/dataviz-motion.css',
  'app/landing-motion.css',
  'app/status/status-motion.css',
  'app/welcome/welcome-motion.css',
  'app/drive/drive-motion.css',
];

describe('site motion budget', () => {
  it('keeps every chrome duration within the budget', () => {
    const root = fileURLToPath(new URL('.', import.meta.url));
    const violations = checkMotionBudget({ root, canvasStylesheets: CONTENT_STYLESHEETS });
    expect(formatViolations(violations)).toBe('');
  });
});
