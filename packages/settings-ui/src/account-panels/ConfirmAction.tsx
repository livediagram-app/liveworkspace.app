'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@liveworkspace/ui';
import { BUTTON } from './account-ui';

// A destructive button that asks first, in place: Revoke becomes Revoke now and Keep (TokensPanel), Delete becomes
// Delete now and Keep (webhooks). The button pressed is swapped for the next step's, so the keyboard follows it: to
// Keep (the safe answer) when asked, back to the first button when kept. Not on the first render, where nothing here
// had focus.
export function ConfirmAction({
  label,
  confirmLabel,
  onConfirm,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  // The confirmed step on its way: a second press sends nothing more (a second DELETE would answer "not there" and
  // say so under a removal that worked). Busy keeps the keyboard on the button (busy-buttons.md).
  const [pending, setPending] = useState(false);
  const confirm = async () => {
    if (pending) return;
    setPending(true);
    try {
      await onConfirm();
    } finally {
      setPending(false);
    }
  };
  const firstRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  // A layout effect: the button that had the keyboard goes in this commit, and its swap takes it in the same one.
  useLayoutEffect(() => {
    if (!asked.current) return;
    (confirming ? keepRef : firstRef).current?.focus();
  }, [confirming]);
  const ask = (next: boolean) => {
    asked.current = true;
    setConfirming(next);
  };

  return confirming ? (
    <span className="flex gap-1">
      <Button
        variant="none"
        className={BUTTON.danger}
        busy={pending}
        onClick={() => void confirm()}
      >
        {confirmLabel}
      </Button>
      <button ref={keepRef} type="button" className={BUTTON.secondary} onClick={() => ask(false)}>
        Keep
      </button>
    </span>
  ) : (
    <button ref={firstRef} type="button" className={BUTTON.danger} onClick={() => ask(true)}>
      {label}
    </button>
  );
}
