"use client";

import { useRef, useState } from 'react';
import { PROMO_POSTER, PROMO_VIDEO } from '@/data/promo-video';

/** The promo video on the About page: closed at first, then opened in place. */
export function PromoVideoFold() {
  const video = useRef<HTMLVideoElement>(null);
  // The video is added on first open, so a closed fold downloads nothing.
  const [opened, setOpened] = useState(false);

  return (
    <details
      className="border"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
        else video.current?.pause();
      }}
    >
      <summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-semibold hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
        <span className="pl-1">Watch the video (18 seconds)</span>
      </summary>
      <div className="border-t p-4">
        {opened && (
          <video
            ref={video}
            className="aspect-video w-full border"
            src={PROMO_VIDEO}
            poster={PROMO_POSTER}
            controls
            playsInline
            preload="metadata"
            aria-label="LyricsLeap promo video"
          />
        )}
      </div>
    </details>
  );
}
