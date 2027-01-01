'use client';

// The foot (docs/specs/040-publishing/publishing.md "The Publish panel" 9), pinned under the scrolling body: the
// primary button on the right (Publish, Publish 3 Changes, Publish Again), Preview just left of it to try the site
// first, Unpublish on the left while live, and
// Unpublish's confirmation opening in the foot with its consequence spelt out. While live, an Editor who may keep rules
// has an arrow joined to the primary button (Publish Later, Publish on a Schedule), whose form opens over the foot,
// and a line above the buttons for each rule set (docs/specs/013-workspace/automations.md "Shortcuts"). Before the first publish its button
// submits the address form by `form`, so Enter in the field and the button do the same.
import { useEffect, useRef, useState } from 'react';
import { Button } from '@livesites/ui';
import { PreviewButton } from '@/components/site/preview/PreviewButton';
import { freeAddressLabel, type PublishStatus } from '@livesites/api-schema/publish';
import { unpublishSite } from './publish-client';
import {
  clearPublishRun,
  openPublishForm,
  startPublish,
  usePublishState,
  type PublishForm,
} from './publish-store';
import { PublishTimeForm } from '@/components/shortcuts/publish-form-panel';
import { PublishArrow, PublishRuleLines } from '@/components/shortcuts/PublishRules';
import { useShortcutRules } from '@/components/shortcuts/use-shortcut-rules';
import { ActionError, Reveal } from './publish-ui';
import { usePublishAction } from './usePublishAction';

/** The primary button's words: what pressing it does next. */
export function publishLabel(status: PublishStatus, running: boolean): string {
  if (running) return 'Publishing';
  if (status.state === 'never') return 'Publish';
  if (status.state !== 'live') return 'Publish Again';
  const changes = status.changes ?? 0;
  return changes > 0
    ? `Publish ${changes} ${changes === 1 ? 'Change' : 'Changes'}`
    : 'Publish Again';
}

export function PublishFoot({
  status,
  running,
  blocked,
  firstPublish,
}: {
  status: PublishStatus;
  running: boolean;
  /** The site as it is now would be stopped (no pages). */
  blocked: boolean;
  /** Before the first publish: the address form the button submits, and whether its name may be used. */
  firstPublish: { formId: string; ready: boolean } | null;
}) {
  const action = usePublishAction();
  const [confirming, setConfirming] = useState(false);
  const shortcut = useShortcutRules();
  const form = usePublishState((s) => s.form);
  // The form stays drawn while it folds away.
  const [lastForm, setLastForm] = useState<PublishForm | null>(form);
  if (form && form !== lastForm) setLastForm(form);
  // Closed, it hands focus to the arrow it is one press from; it is only there to take it once the row is drawn again.
  const arrow = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !form) arrow.current?.focus({ preventScroll: true });
    wasOpen.current = !!form;
  }, [form]);
  if (status.state === 'taken-down' || status.state === 'suspended') return null;
  const live = status.state === 'live';
  const canUnpublish = live && status.can.manage;
  const upToDate = live && (status.changes ?? 0) === 0;
  const label = publishLabel(status, running);
  const host = status.address ? freeAddressLabel(status.address.freeUrl) : 'Its address';
  // Rules publish again what a person published first, so there is none to set until the site is live.
  const rules = live ? shortcut : null;
  const formOpen = !!form && !!rules;
  const disabled = running || blocked || (firstPublish !== null && !firstPublish.ready);
  return (
    <div
      data-publish-foot=""
      // On a phone it fits the drawer (85dvh) under the handle and title, so its end is never cut off.
      className="max-h-[78dvh] max-sm:max-h-[calc(85dvh-7.5rem)] landscape-phone:max-h-[calc(85dvh-7.5rem)] shrink-0 overflow-y-auto overscroll-contain border-t border-slate-200 bg-white px-5 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900"
    >
      {rules ? (
        <Reveal open={formOpen}>
          {lastForm ? (
            <PublishTimeForm
              key={lastForm}
              form={lastForm}
              shortcut={rules}
              onClose={() => openPublishForm(null)}
            />
          ) : null}
        </Reveal>
      ) : null}
      {rules && !formOpen && !confirming ? (
        <PublishRuleLines shortcut={rules} status={status} />
      ) : null}
      <Reveal open={confirming && canUnpublish}>
        <div className="pb-3.5">
          <p className="text-sm leading-snug text-slate-700 dark:text-slate-200">
            Unpublish this site? {host} shows “This site isn’t published” within a minute, and its
            address stays yours for 30 days. Publishing again brings it back. After 30 days its
            published versions are deleted; the site stays here to edit.
          </p>
          {action.error && action.error.key === 'unpublish' ? (
            <ActionError message={action.error.message} className="pt-2" />
          ) : null}
        </div>
      </Reveal>
      <div
        className={
          formOpen
            ? 'hidden'
            : // Stays in view while the lines above it scroll. On a phone the arrow takes the room, so Publish has a
              // row of its own in reach of a thumb.
              `sticky -bottom-3.5 -mb-3.5 flex items-center gap-2 bg-white pb-3.5 dark:bg-slate-900 ${rules && !confirming ? 'max-sm:flex-wrap' : ''}`
        }
      >
        {confirming && canUnpublish ? (
          <>
            <Button
              size="md"
              variant="secondary"
              busy={action.busy === 'unpublish'}
              disabled={running}
              onClick={() =>
                void action.run('unpublish', unpublishSite).then((ok) => {
                  if (!ok) return;
                  setConfirming(false);
                  // The last publish's "Your Site Is Live" is not so any more.
                  clearPublishRun();
                })
              }
            >
              {action.busy === 'unpublish' ? 'Unpublishing' : 'Unpublish Site'}
            </Button>
            <Button size="md" className="ml-auto" onClick={() => setConfirming(false)}>
              Keep It Live
            </Button>
          </>
        ) : (
          <>
            {canUnpublish ? (
              <Button
                size="md"
                variant="ghost"
                // Its words sit on the foot's edge while the arrow takes room, so the primary button keeps one line.
                className={rules ? '-ml-4' : ''}
                disabled={running}
                onClick={() => setConfirming(true)}
              >
                Unpublish
              </Button>
            ) : null}
            <span className="ml-auto">
              <PreviewButton />
            </span>
            <span className={`flex ${rules ? 'max-sm:w-full' : ''}`}>
              <Button
                size="md"
                className={`min-w-28 whitespace-nowrap ${rules ? 'rounded-r-none max-sm:flex-1' : ''}`}
                variant={upToDate ? 'secondary' : 'primary'}
                busy={running}
                disabled={disabled && !running}
                {...(firstPublish
                  ? { type: 'submit' as const, form: firstPublish.formId }
                  : { onClick: () => void startPublish() })}
              >
                {label}
              </Button>
              {rules ? (
                <PublishArrow ref={arrow} shortcut={rules} quiet={upToDate} disabled={running} />
              ) : null}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
