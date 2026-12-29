'use client';

// The Free Address section (docs/specs/040-publishing/publishing.md "The Publish panel" 3): the free address with its
// state, Copy Link, Open Site and Change Address, which opens the field in place. The custom domain is its own
// section (CustomDomainRow).
import { useState } from 'react';
import { Button, lucideGlyph, useCopiedFlash } from '@livesites/ui';
import { lucideCheck, lucideCopy, lucideExternalLink } from '@liveworkspace/icons/lucide';
import { freeAddressLabel, type PublishStatus } from '@livesites/api-schema/publish';
import { AddressField, useAddressCheck } from './AddressField';
import { changeAddress } from './publish-client';
import { PanelHeading, Reveal, RowButton, StateDot } from './publish-ui';
import { finishName } from './publish-words';
import { usePublishAction } from './usePublishAction';

const CopyIcon = lucideGlyph(lucideCopy, 14);
const CheckIcon = lucideGlyph(lucideCheck, 14);
const OpenIcon = lucideGlyph(lucideExternalLink, 14);

export function PublishAddresses({ status }: { status: PublishStatus }) {
  const address = status.address;
  if (!address) return null;
  const live = status.state === 'live';
  const domainLive = status.domain?.state === 'live';
  return (
    <section aria-labelledby="publish-addresses" className="flex flex-col gap-2.5">
      <PanelHeading id="publish-addresses">Free Address</PanelHeading>
      <FreeAddress
        status={status}
        label={freeAddressLabel(address.freeUrl)}
        url={address.freeUrl}
        line={
          !live
            ? 'Not live · free address'
            : domainLive
              ? `Sends visitors to ${status.domain!.hostname}`
              : 'Live · free address'
        }
        tone={live ? 'live' : 'idle'}
      />
    </section>
  );
}

function FreeAddress({
  status,
  label,
  url,
  line,
  tone,
}: {
  status: PublishStatus;
  label: string;
  url: string;
  line: string;
  tone: 'live' | 'idle';
}) {
  const { copied, flash } = useCopiedFlash();
  const [changing, setChanging] = useState(false);
  const [name, setName] = useState(status.address?.name ?? '');
  // Checked and saved as it will be kept: a hyphen still being typed at the end is not part of it.
  const chosen = finishName(name);
  const check = useAddressCheck(chosen, status.address?.name ?? null);
  const action = usePublishAction();
  const copy = () => {
    void navigator.clipboard?.writeText(status.address?.url ?? url).then(
      () => flash(),
      () => {},
    );
  };
  const save = async () => {
    const ok = await action.run('address', (who, id) => changeAddress(who, id, chosen));
    if (ok) setChanging(false);
  };
  return (
    <div className="flex flex-col rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
      <div className="flex items-center gap-3">
        <StateDot tone={tone} />
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{label}</p>
          <p className="text-[13px] text-slate-600 dark:text-slate-400">{line}</p>
        </div>
        <RowButton label={copied ? 'Copied' : 'Copy Link'} onClick={copy}>
          {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
        </RowButton>
        {status.state === 'live' ? (
          <RowButton label="Open Site" href={status.address?.url ?? url}>
            <OpenIcon aria-hidden />
          </RowButton>
        ) : null}
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Link copied' : ''}
      </span>
      {status.can.manage ? (
        <>
          <Reveal open={!changing}>
            <div className="pt-3">
              <Button
                size="xs"
                variant="secondary"
                onClick={() => {
                  setName(status.address?.name ?? '');
                  action.clearError();
                  setChanging(true);
                }}
              >
                Change Address
              </Button>
            </div>
          </Reveal>
          <Reveal open={changing}>
            <form
              className="flex flex-col gap-2 pt-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <AddressField
                value={name}
                onChange={setName}
                base={status.freeAddressBase}
                check={check}
                hint="The old address forwards here for 30 days."
                autoFocus={changing}
              />
              {action.error ? (
                <p role="alert" className="text-sm text-red-700 dark:text-red-300">
                  {action.error.message}
                </p>
              ) : null}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  type="submit"
                  busy={action.busy !== null}
                  disabled={check.verdict !== 'ok' || !chosen || chosen === status.address?.name}
                >
                  {action.busy ? 'Saving' : 'Save Address'}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setChanging(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </Reveal>
        </>
      ) : null}
    </div>
  );
}
