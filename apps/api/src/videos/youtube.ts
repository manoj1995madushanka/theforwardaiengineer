import { BadGatewayException, UnprocessableEntityException } from '@nestjs/common';
import type { VideoLookup } from '@portfolio/shared';

/** YouTube's answers for a malformed id, a video that can't be embedded, a private one and an unknown one. */
const REFUSED = [400, 401, 403, 404];

/** D6: asks YouTube for a video's title, without an API key (specs/3-data-and-api.md, "Video lookup"). */
export async function lookUpVideo(youtubeId: string): Promise<VideoLookup> {
  // Built from the id alone, so the server never fetches an address somebody typed.
  const url = new URL('https://www.youtube.com/oembed');
  url.searchParams.set('url', `https://www.youtube.com/watch?v=${youtubeId}`);
  url.searchParams.set('format', 'json');

  let status: number | undefined;
  let title: unknown;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) }); // covers reading the body too
    status = res.status;
    if (res.ok) title = ((await res.json()) as { title?: unknown } | null)?.title;
  } catch {
    // No answer in time, no connection, or an answer that isn't JSON: there is no title.
  }
  if (status && REFUSED.includes(status))
    throw new UnprocessableEntityException("url: YouTube didn't find this video, or it can't be embedded");
  if (typeof title !== 'string' || !title.trim())
    throw new BadGatewayException("url: YouTube didn't answer. Try again, or type the title yourself.");
  return { youtubeId, title: title.trim(), thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` };
}
