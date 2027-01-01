// The open courses in the knowledgebases of the space someone is in (livemanage/docs/specs/006-person/journeys.md "Starting one").
import type { SpaceCourse } from '@liveworkspace/index-client';
import { indexClient } from '@liveworkspace/workbench/lib/index-client';
import { useEffect, useState } from 'react';

/** Null while they load. `space` is a team's id, 'own' for the reader's own space, or null to ask nothing. */
export function useSpaceCourses(space: string | null): {
  courses: readonly SpaceCourse[] | 'failed' | null;
  retry: () => void;
} {
  const [read, setRead] = useState<{ space: string; courses: SpaceCourse[] | 'failed' } | null>(
    null,
  );
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!space) return;
    const stop = new AbortController();
    indexClient
      .spaceCourses(space === 'own' ? { own: 1 } : { team: space }, { signal: stop.signal })
      .then(({ courses }) => setRead({ space, courses }))
      .catch(() => stop.signal.aborted || setRead({ space, courses: 'failed' }));
    return () => stop.abort();
  }, [space, tries]);
  return {
    courses: read && read.space === space ? read.courses : null,
    retry: () => {
      setRead(null);
      setTries((n) => n + 1);
    },
  };
}
