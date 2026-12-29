'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

// When a scene plays (SiteScene.tsx): its motion is CSS, every piece paused at its first frame once this mounts
// (`ss-armed`) and running from the moment the scene is 40% in view (`ss-play`), once per visit. The hero plays on
// load. With no script nothing is armed, so the CSS runs at load and the scene settles where it ends; under reduced
// motion the stylesheet shows the finished frame whatever the classes say.

const IN_VIEW = 0.4;

export function ScenePlayer({ play, children }: { play: 'load' | 'view'; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'armed' | 'playing'>(
    play === 'load' ? 'playing' : 'idle',
  );

  useEffect(() => {
    if (play === 'load') return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    setState((s) => (s === 'idle' ? 'armed' : s));
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setState('playing');
        observer.disconnect();
      },
      { threshold: IN_VIEW },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [play]);

  const className =
    state === 'armed' ? 'ss-armed' : state === 'playing' ? 'ss-armed ss-play' : undefined;
  return (
    <div ref={ref} className={className} data-scene-state={state}>
      {children}
    </div>
  );
}
