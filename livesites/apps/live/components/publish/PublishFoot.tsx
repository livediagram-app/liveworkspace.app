'use client';

// The foot (docs/specs/040-publishing/publishing.md "The Publish panel" 9), pinned under the scrolling body: the
// primary button on the right (Publish, Publish 3 Changes, Publish Again), Preview just left of it to try the site
// first, Unpublish on the left while live, and
// Unpublish's confirmation opening in the foot with its consequence spelt out. Before the first publish its button
// submits the address form by `form`, so Enter in the field and the button do the same.
import { useState } from 'react';
import { Button } from '@livesites/ui';
import { PreviewButton } from '@/components/site/preview/PreviewButton';
import { freeAddressLabel, type PublishStatus } from '@livesites/api-schema/publish';
import { unpublishSite } from './publish-client';
import { startPublish } from './publish-store';
import { Reveal } from './publish-ui';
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
  if (!status.can.publish || status.state === 'taken-down' || status.state === 'suspended')
    return null;
  const live = status.state === 'live';
  const canUnpublish = live && status.can.manage;
  const upToDate = live && (status.changes ?? 0) === 0;
  const label = publishLabel(status, running);
  const host = status.address ? freeAddressLabel(status.address.freeUrl) : 'Its address';
  const disabled = running || blocked || (firstPublish !== null && !firstPublish.ready);
  return (
    <div
      data-publish-foot=""
      className="shrink-0 border-t border-slate-200 bg-white px-5 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900"
    >
      <Reveal open={confirming && canUnpublish}>
        <div className="pb-3.5">
          <p className="text-sm leading-snug text-slate-700 dark:text-slate-200">
            Unpublish this site? {host} shows “This site isn’t published” within a minute, and its
            address stays yours for 30 days. Publishing again brings it back.
          </p>
          {action.error && action.error.key === 'unpublish' ? (
            <p role="alert" className="pt-2 text-sm text-red-700 dark:text-red-300">
              {action.error.message}
            </p>
          ) : null}
        </div>
      </Reveal>
      <div className="flex items-center gap-2">
        {confirming && canUnpublish ? (
          <>
            <Button
              size="md"
              variant="secondary"
              busy={action.busy === 'unpublish'}
              disabled={running}
              onClick={() =>
                void action.run('unpublish', unpublishSite).then((ok) => ok && setConfirming(false))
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
                disabled={running}
                onClick={() => setConfirming(true)}
              >
                Unpublish
              </Button>
            ) : null}
            <span className="ml-auto">
              <PreviewButton />
            </span>
            <Button
              size="md"
              className="min-w-28"
              variant={upToDate ? 'secondary' : 'primary'}
              busy={running}
              disabled={disabled && !running}
              {...(firstPublish
                ? { type: 'submit' as const, form: firstPublish.formId }
                : { onClick: () => void startPublish() })}
            >
              {label}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
