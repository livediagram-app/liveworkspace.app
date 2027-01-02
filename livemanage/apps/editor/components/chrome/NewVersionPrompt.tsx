'use client';

// "A new version of livemanage is ready.": the shared
// prompt (@liveworkspace/workbench/components/chrome/NewVersionPrompt), bound to this editor's design
// format number, its server release store and its build id.
import { PERSON_FORMAT } from '@livemanage/api-schema';
import { NewVersionPrompt as SharedNewVersionPrompt } from '@liveworkspace/workbench/components/chrome/NewVersionPrompt';
import {
  EDITOR_BUILD_ID,
  serverFormat,
  subscribeServerRelease,
} from '@liveworkspace/workbench/lib/server-release';

export function NewVersionPrompt(props: { hasUnsavedChanges: () => boolean }) {
  return (
    <SharedNewVersionPrompt
      product="livemanage"
      editorFormat={PERSON_FORMAT}
      serverFormat={serverFormat}
      subscribe={subscribeServerRelease}
      buildMetaName="livemanage-build"
      editorBuildId={EDITOR_BUILD_ID}
      {...props}
    />
  );
}
