import type { VideoView } from '@portfolio/shared';
import { useState } from 'react';

/** YouTube's own picture of a video: 480×360, with black bars above and below that a 16:9 crop removes. */
export const thumbnailUrl = (youtubeId: string) => `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;

/** The play button is gone once pressed, so the keyboard carries on in the player that replaces it. */
const takeFocus = (player: HTMLIFrameElement | null) => player?.focus();

/** V2: a thumbnail with a play sign. Nothing loads from youtube-nocookie.com until it is pressed. */
export function VideoPlayer({ video }: { video: VideoView }) {
  const [playing, setPlaying] = useState(false);
  const box = 'block aspect-video w-full rounded-md bg-on-sign';
  if (playing)
    return (
      <iframe
        ref={takeFocus}
        src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1`}
        title={video.title}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        className={box}
      />
    );
  return (
    <button type="button" onClick={() => setPlaying(true)} className={`relative cursor-pointer ${box}`}>
      <span className="sr-only">Play {video.title}</span>
      <img
        src={thumbnailUrl(video.youtubeId)}
        alt=""
        width={480}
        height={360}
        loading="lazy"
        className="size-full rounded-md object-cover"
      />
      <svg
        viewBox="0 0 58 40"
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 w-[58px] -translate-x-1/2 -translate-y-1/2"
      >
        <rect width="58" height="40" rx="6" className="fill-sign" />
        <path d="M23 11 38 20 23 29Z" className="fill-on-sign" />
      </svg>
    </button>
  );
}
