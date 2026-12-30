'use client';
// Start a Site's Describe It (docs/specs/030-site/site-ai.md "Describe It"): the words for the site, in the shared
// describe field every product's Describe It uses (DescribePrompt), over the start. Make the Site writes the closest
// template in those words, in the theme that suits it; Cancel goes back to the start as it was.
import { useEffect, useRef, useState } from 'react';
import { DescribePrompt } from '@liveworkspace/automations-ui/DescribePrompt';
import { DialogFooter } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { lucideSparkles } from '@liveworkspace/icons/lucide';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { Button, ButtonContent, buttonClassName, lucideGlyph } from '@livesites/ui';
import { SITE_AI_WORDS } from '@livesites/api-schema';
import { SITE_DESCRIBE_MAX } from '@livesites/templates/site/describe';
import { useAuthHrefs } from '@/components/chrome/auth-shared';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { startSiteHeroArt } from './StartSiteHeroArt';

const SparklesIcon = lucideGlyph(lucideSparkles, 14);
const TITLE_ID = 'describe-site-title';

const EXAMPLES = [
  {
    label: 'Bike Repair Shop',
    text: 'A neighbourhood bike repair shop in Leeds: services and prices, opening hours, and how to book a repair.',
  },
  {
    label: 'Yoga Studio',
    text: 'A small yoga studio with a weekly class timetable, the teachers, first-class offers and a way to get in touch.',
  },
  {
    label: 'Wedding',
    text: 'Our wedding next summer: the day, the venue and how to get there, where to stay, and a way to reply.',
  },
] as const;

export function DescribeSiteDialog({
  busy,
  error,
  onMake,
  onCancel,
}: {
  busy: boolean;
  // What went wrong with the last Make the Site, or null.
  error: string | null;
  onMake: (words: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
  }, []);
  const { signInHref } = useAuthHrefs();
  const ready = text.trim().length > 0 && !busy;
  const make = () => {
    if (ready) onMake(text.trim());
  };
  const needsAccount = error === SITE_AI_WORDS.needsAccount;
  return (
    <Dialog open onClose={onCancel} titleId={TITLE_ID} size="xl" phoneSheet>
      <HeroDialogHeader
        art={startSiteHeroArt}
        titleId={TITLE_ID}
        title="Describe It"
        subtitle="Say what the site is for, and AI writes a first version to change."
        help={<HelpArticleLink article="templates" variant="header" />}
        onClose={onCancel}
        underHandle
      />
      <div className="overflow-y-auto">
        <DescribePrompt
          ref={box}
          dataAttr="data-describe-site"
          label="What Is the Site For?"
          text={text}
          onText={setText}
          max={SITE_DESCRIBE_MAX}
          placeholder="What is the site for, and who is it for?"
          examples={EXAMPLES}
          busy={busy}
          said={error && !needsAccount ? error : null}
          source={(id) =>
            needsAccount ? (
              // The api's refusal, the backstop should a guest reach it before sign-in answered (site-ai.md "A
              // guest"): the words say why, and Sign In comes back to this site.
              <div
                id={id}
                role="alert"
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60"
              >
                <p className="text-sm text-slate-700 dark:text-slate-200">
                  Describing with AI needs an account.
                </p>
                <a href={signInHref} className={buttonClassName({ size: 'xs' })}>
                  <ButtonContent>Sign In</ButtonContent>
                </a>
              </div>
            ) : (
              <p id={id} className="text-[12px] text-slate-600 dark:text-slate-300">
                The closest template is rewritten in your words, in the theme that suits it.
                Pictures stay as samples to replace.
              </p>
            )
          }
          onSubmit={make}
        />
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" busy={busy} disabled={!ready && !busy} onClick={make}>
          <SparklesIcon aria-hidden />
          {busy ? 'Writing the Site' : 'Make the Site'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
