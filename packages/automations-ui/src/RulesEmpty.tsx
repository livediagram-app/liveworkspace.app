'use client';

// The Rules list with no rules (liveplanner/docs/specs/026-plan/automations.md "The Automations screen": Empty): the bolt, No
// Rules Yet, what a rule does, New Rule, Describe a Rule and How Rules Work, then Start From a Template with the
// gallery below. The shared EmptyState, so it reads as every other empty surface in the editor.

import type { ReactNode } from 'react';
import { Button, EmptyState, PlusIcon, SparkleIcon } from '@liveworkspace/ui';
import { BoltIcon } from './glyphs';
import { useAutomationsKit } from './kit-context';
import { TemplatesGallery } from './TemplatesGallery';

export function RulesEmpty({
  onNew,
  onTemplate,
  onDescribe,
  gallery,
}: {
  onNew: () => void;
  onTemplate: (id: string) => void;
  // Absent while the person has No AI on.
  onDescribe?: (() => void) | undefined;
  // In place of the plain gallery, for an app whose templates suggest.
  gallery?: ReactNode;
}) {
  const kit = useAutomationsKit();
  return (
    <div data-rules-empty="" className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-6">
      <EmptyState
        icon={<BoltIcon size={24} />}
        title="No rules yet"
        description={kit.plumbing.words.empty}
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="primary" size="sm" onClick={onNew}>
            <PlusIcon size={14} />
            New Rule
          </Button>
          {onDescribe ? (
            <Button variant="secondary" size="sm" onClick={onDescribe}>
              <SparkleIcon size={14} />
              Describe a Rule
            </Button>
          ) : null}
          {kit.helpButton}
        </div>
      </EmptyState>
      <div className="mt-6">{gallery ?? <TemplatesGallery onPick={onTemplate} />}</div>
    </div>
  );
}
