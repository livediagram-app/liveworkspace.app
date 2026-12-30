'use client';
// Making a plan for a Contact form's answers (docs/specs/030-site/section-library.md "A plan made for the answers"):
// one request at a time, busy while it runs, its refusal in the api's own words.
import { useCallback, useRef, useState } from 'react';
import type { ContactPlanAnswer, ContactPlanRequest } from '@livesites/api-schema';
import { ConnectedError, connectedApi } from '@/lib/api/connected';
import { track } from '@/lib/telemetry';

export const CONTACT_PLAN_FAILED = "Couldn't make the plan. Try again.";

export function useContactPlanCreate(ownerId: string | null, form: ContactPlanRequest) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const create = useCallback(async (): Promise<ContactPlanAnswer | null> => {
    if (!ownerId || running.current) return null;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      const made = await connectedApi.contactPlan(ownerId, form);
      track('Document', 'Created', 'SiteContactPlan');
      return made;
    } catch (err) {
      setError(err instanceof ConnectedError ? err.message : CONTACT_PLAN_FAILED);
      return null;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [ownerId, form]);
  return { create, busy, error };
}
