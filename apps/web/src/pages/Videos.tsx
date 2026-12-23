import { useVideos } from '../api.js';
import { H1, Page } from '../components/Page.js';
import { Empty, Failed, Loading } from '../components/States.js';
import { VideoPlayer } from '../components/VideoPlayer.js';

/** V1: every published video, newest first. Each plays here, in place of its thumbnail. */
export function Videos() {
  const videos = useVideos();
  return (
    <Page title="Videos">
      <section className="band">
        <div>
          <H1>Videos</H1>
          <p className="mt-3">Videos about building software and AI tools.</p>
          <div className="mt-6.5">
            {videos.isPending ? (
              <Loading>Loading the videos</Loading>
            ) : !videos.data ? ( // a failed refresh keeps the list, so a playing video isn't cut off
              <Failed retry={() => void videos.refetch()}>Couldn't load the videos.</Failed>
            ) : !videos.data.length ? (
              <Empty>Nothing here yet. The videos I publish will appear here.</Empty>
            ) : (
              <ul
                aria-label="Videos"
                className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-x-5 gap-y-7"
              >
                {videos.data.map((video) => (
                  <li key={video.youtubeId}>
                    <VideoPlayer video={video} />
                    <h2 className="mt-3 text-[22px]">{video.title}</h2>
                    {video.note && <p className="mt-1.5">{video.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </Page>
  );
}
