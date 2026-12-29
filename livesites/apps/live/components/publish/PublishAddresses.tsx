'use client';

// The Addresses section (docs/specs/040-publishing/publishing.md "The Publish panel" 2): the free address with its
// state and Copy, Open and Change Address, then the custom domain (CustomDomainRow).
import { useState } from 'react';
import { Button, lucideGlyph, useCopiedFlash } from '@livesites/ui';
import { lucideCheck, lucideCopy, lucideExternalLink } from '@liveworkspace/icons/lucide';
import { freeAddressLabel, type PublishStatus } from '@livesites/api-schema/publish';
import { AddressField, useAddressCheck } from './AddressField';
import { changeAddress } from './publish-client';
import { CustomDomainRow } from './CustomDomainRow';
import { PanelHeading, RowButton, StateDot } from './publish-ui';
import { usePublishAction } from './usePublishAction';

const CopyIcon = lucideGlyph(lucideCopy, 14);
const CheckIcon = lucideGlyph(lucideCheck, 14);
const OpenIcon = lucideGlyph(lucideExternalLink, 14);

export function PublishAddresses({
  status,
  onUpgrade,
}: {
  status: PublishStatus;
  onUpgrade: () => void;
}) {
  const address = status.address;
  if (!address) return null;
  const live = status.state === 'live';
  const domainLive = status.domain?.state === 'live';
  return (
    <section aria-labelledby="publish-addresses" className="flex flex-col gap-2.5">
      <PanelHeading id="publish-addresses">Addresses</PanelHeading>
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
      <CustomDomainRow status={status} onUpgrade={onUpgrade} />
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
  const check = useAddressCheck(name, status.address?.name ?? null);
  const action = usePublishAction();
  const copy = () => {
    void navigator.clipboard?.writeText(status.address?.url ?? url).then(
      () => flash(),
      () => {},
    );
  };
  const save = async () => {
    const ok = await action.run('address', (who, id) => changeAddress(who, id, name));
    if (ok) setChanging(false);
  };
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <div className="flex items-center gap-2.5">
        <StateDot tone={tone} />
        <div className="min-w-0 flex-1 leading-snug">
          <p className="truncate font-semibold text-slate-900 dark:text-slate-100">{label}</p>
          <p className="text-[13px] text-slate-600 dark:text-slate-400">{line}</p>
        </div>
        <RowButton label={copied ? 'Copied' : 'Copy Address'} onClick={copy}>
          {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
        </RowButton>
        {status.state === 'live' ? (
          <RowButton label="Open Site" href={status.address?.url ?? url}>
            <OpenIcon aria-hidden />
          </RowButton>
        ) : null}
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Address copied' : ''}
      </span>
      {status.can.manage && !changing ? (
        <div>
          <Button
            size="xs"
            variant="secondary"
            onClick={() => {
              setName(status.address?.name ?? '');
              setChanging(true);
            }}
          >
            Change Address
          </Button>
        </div>
      ) : null}
      {changing ? (
        <form
          className="flex flex-col gap-2"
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
            autoFocus
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            The old address sends visitors to the new one for 30 days, then anyone may claim it.
          </p>
          {action.error ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {action.error.message}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              size="sm"
              type="submit"
              disabled={
                action.busy !== null ||
                check.verdict !== 'ok' ||
                !name ||
                name === status.address?.name
              }
            >
              {action.busy ? 'Saving' : 'Save Address'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setChanging(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
