'use client';

// "A new version of livepeople is ready.": the shared
// prompt (@liveworkspace/workbench/components/chrome/NewVersionPrompt), bound to this editor's design
// format number, its server release store and its build id.
import { PERSON_FORMAT } from '@livepeople/api-schema';
import { NewVersionPrompt as SharedNewVersionPrompt } from '@liveworkspace/workbench/components/chrome/NewVersionPrompt';
import {
  EDITOR_BUILD_ID,
  serverFormat,
  subscribeServerRelease,
} from '@liveworkspace/workbench/lib/server-release';

export function NewVersionPrompt(props: { hasUnsavedChanges: () => boolean; reload?: () => void }) {
  return (
    <SharedNewVersionPrompt
      product="livepeople"
      editorFormat={PERSON_FORMAT}
      serverFormat={serverFormat}
      subscribe={subscribeServerRelease}
      buildMetaName="livepeople-build"
      editorBuildId={EDITOR_BUILD_ID}
      {...props}
    />
  );
}
