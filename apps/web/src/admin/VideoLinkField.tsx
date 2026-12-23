import { type VideoLookup, videoLookupInput, youtubeIdFromUrl } from '@portfolio/shared';
import { useRef, useState } from 'react';
import { request, RequestError } from '../api.js';
import { thumbnailUrl } from '../components/VideoPlayer.js';
import { described, FieldShell, input } from './fields.js';

/** Kept in place of an id when the text isn't a video's link, so the schema refuses it and the form counts it as typed. */
const NOT_A_VIDEO = 'not a video';
const isId = (value: string) => value !== '' && value !== NOT_A_VIDEO;

type Outcome = { is: 'looking' } | { is: 'refused' | 'unanswered'; message: string };

/**
 * D6: a YouTube link, stored as the video's id. A new link is looked up: its thumbnail appears, and its title fills the
 * title field unless something else was typed there. Then YouTube's title is offered instead.
 */
export function VideoLinkField({
  id,
  label,
  hint,
  value,
  onChange,
  title,
  onTitle,
  error,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (youtubeId: string) => void;
  title: string;
  /** Takes the title as it is by then, because it may be typed while YouTube is asked. */
  onTitle: (change: (current: string) => string) => void;
  error?: string;
}) {
  const [typed, setTyped] = useState('');
  const [outcome, setOutcome] = useState<Outcome>();
  const [found, setFound] = useState<VideoLookup>();
  const latest = useRef(0); // only the answer for the last link counts

  // What was typed stays as it is, until the stored video itself changes elsewhere.
  const text = isId(value) && youtubeIdFromUrl(typed) !== value ? `https://www.youtube.com/watch?v=${value}` : typed;

  const lookUp = async (url: string) => {
    const turn = ++latest.current;
    setOutcome({ is: 'looking' });
    try {
      const video = await request<VideoLookup>('POST', '/api/admin/videos/lookup', { url });
      if (turn !== latest.current) return;
      setOutcome(undefined);
      setFound(video);
      onTitle((current) => (!current.trim() || current === found?.title ? video.title : current));
    } catch (e) {
      if (turn !== latest.current) return;
      const message = (e instanceof RequestError && e.messages[0]) || 'Something went wrong. Try again.';
      const refused = e instanceof RequestError && e.status === 422;
      setOutcome({ is: refused ? 'refused' : 'unanswered', message: message.replace(/^url: /, '') });
      if (refused) onChange(NOT_A_VIDEO);
    }
  };

  const change = (next: string) => {
    setTyped(next);
    const youtubeId = youtubeIdFromUrl(next);
    if (youtubeId && youtubeId === value) return; // the same video, such as with a start time added
    onChange(youtubeId ?? (next.trim() ? NOT_A_VIDEO : ''));
    if (youtubeId) return void lookUp(next);
    latest.current++;
    setOutcome(undefined);
  };

  /** Says so when the text isn't a video's link, once it is finished. */
  const check = () => {
    if (value !== NOT_A_VIDEO || outcome) return;
    const message = videoLookupInput.safeParse({ url: typed }).error?.issues[0]?.message;
    if (message) setOutcome({ is: 'refused', message });
  };

  const problem = (outcome?.is === 'refused' && outcome.message) || error;
  const offer = !outcome && found?.youtubeId === value && found.title !== title ? found.title : undefined;
  const small = 'min-h-11 cursor-pointer font-semibold text-link underline';
  return (
    <>
      <FieldShell id={id} label={label} hint={hint} error={problem}>
        <input
          id={id}
          type="url"
          value={text}
          onChange={(e) => change(e.target.value)}
          onBlur={check}
          className={input}
          {...described(id, hint, problem)}
        />
      </FieldShell>
      <output className="block text-[15px] text-muted">
        {outcome?.is === 'looking' && <span className="mt-1 block">Looking up the video</span>}
        {outcome?.is === 'refused' && <span className="sr-only">{outcome.message}</span>}
        {outcome?.is === 'unanswered' && (
          <span className="mt-1 block">
            <span className="text-error">{outcome.message}</span>{' '}
            <button type="button" className={small} onClick={() => void lookUp(text)}>
              Try again
            </button>
          </span>
        )}
        {offer && (
          <span className="mt-1 block">
            On YouTube it's called "{offer}".{' '}
            <button type="button" className={small} onClick={() => onTitle(() => offer)}>
              Use YouTube's title
            </button>
          </span>
        )}
      </output>
      {isId(value) && outcome?.is !== 'looking' && (
        <img
          src={thumbnailUrl(value)}
          alt="Thumbnail"
          className="mt-2 aspect-video w-full max-w-xs rounded-md object-cover"
        />
      )}
    </>
  );
}
