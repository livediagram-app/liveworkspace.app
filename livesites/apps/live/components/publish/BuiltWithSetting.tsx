'use client';

// Show "Built with livesites" (docs/specs/030-site/section-library.md "Built with livesites"; docs/specs/040-publishing/
// abuse.md "Reporting a site"): one setting of the site, shown in the Publish panel and in the Design panel's footer
// group, both reading and writing the same thing (the registry's badge, through PUT /publish/badge). One row: the
// line as visitors see it ("Built with" and the livesites logo), a small switch, then one short line under it. Pro
// may hide it; on Free the switch stays on and locked (a lock in its knob), and the line says Pro can hide it, with
// the Pro badge and Upgrade. The api still decides from the owner's plan at every build, whatever the setting says.
import { Brand, Switch, lucideGlyph } from '@livesites/ui';
import { lucideLock } from '@liveworkspace/icons/lucide';
import { ProBadge } from '@liveworkspace/subscription-ui';
import { requestOpenSettings } from '@liveworkspace/workbench/lib/open-settings';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { setBadgeShown } from './publish-client';
import { usePublishAction } from './usePublishAction';

/** The account's Subscription settings: the platform's upgrade path. */
export const openUpgrade = () => requestOpenSettings('subscription');

const LockGlyph = lucideGlyph(lucideLock, 9);

export function BuiltWithSetting({
  status,
  idPrefix,
  onUpgrade = openUpgrade,
}: {
  status: PublishStatus;
  /** Each place draws its own ids. */
  idPrefix: string;
  onUpgrade?: () => void;
}) {
  const action = usePublishAction();
  const free = !status.badge.canHide;
  const shown = free ? true : status.badge.shown;
  const note = `${idPrefix}-built-with-note`;
  return (
    <div className="flex flex-col gap-1.5" data-built-with-setting="">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <span
          aria-hidden="true"
          className={`flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[13px] text-slate-500 transition-opacity duration-short ease-out motion-reduce:transition-none dark:text-slate-400 ${
            shown ? '' : 'opacity-45'
          }`}
        >
          <span>Built with</span>
          <Brand size="xs" />
        </span>
        <Switch
          size="sm"
          checked={shown}
          disabled={free || !status.can.manage}
          busy={action.busy === 'badge'}
          knob={free ? <LockGlyph className="text-slate-400" aria-hidden="true" /> : undefined}
          label="Show “Built with livesites”"
          describedBy={note}
          onChange={(show) => void action.run('badge', (who, d) => setBadgeShown(who, d, show))}
        />
      </div>
      <p
        id={note}
        className="flex items-center gap-1.5 whitespace-nowrap text-xs leading-5 text-slate-500 dark:text-slate-400"
      >
        {free ? (
          <>
            <span>Pro can hide it.</span>
            <ProBadge form="outline" size="sm" label="Part of Pro" />
            {status.can.manage ? (
              <button
                type="button"
                onClick={onUpgrade}
                className="cursor-pointer rounded font-medium text-brand-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-brand-300"
              >
                Upgrade
              </button>
            ) : null}
          </>
        ) : status.can.manage ? (
          'Ends every page. Changes at the next publish.'
        ) : (
          'Ends every page. The owner can hide it.'
        )}
      </p>
      {action.error && action.error.key === 'badge' ? (
        <p role="alert" className="text-xs text-red-700 dark:text-red-300">
          {action.error.message}
        </p>
      ) : null}
    </div>
  );
}
