import { Link, useParams } from 'react-router';
import { RequestError, useProject } from '../api.js';
import { host } from '../components/ItemCard.js';
import { H1, Page } from '../components/Page.js';
import { projectMeta } from '../components/ProjectList.js';
import { Prose } from '../components/Prose.js';
import { Failed, Loading } from '../components/States.js';
import { NotFound } from './NotFound.js';

/** W2: summary, technologies, links, photo, and the body with the problem and the result. Empty parts are left out. */
export function Project() {
  const { slug = '' } = useParams();
  const query = useProject(slug);
  const project = query.data;

  if (query.isError && query.error instanceof RequestError && query.error.status === 404) return <NotFound />;

  const links = project && [
    { text: 'See the code', url: project.repoUrl },
    { text: 'Open the live version', url: project.liveUrl },
  ];
  return (
    <Page title={project?.title ?? 'Work'}>
      <section className="band">
        <div className="max-w-prose!">
          {!project ? (
            <>
              <H1>Work</H1>
              <div className="mt-4">
                {query.isError ? (
                  <Failed retry={() => void query.refetch()}>Couldn't load this project.</Failed>
                ) : (
                  <Loading>Loading the project</Loading>
                )}
              </div>
            </>
          ) : (
            <>
              <p>
                <Link to="/work" className="inline-flex min-h-11 items-center font-semibold">
                  All work
                </Link>
              </p>
              <H1 className="mt-3">{project.title}</H1>
              <p className="mt-3 text-[19px]">{project.summary}</p>
              <p className="mt-2.5 text-[15px] text-muted">{projectMeta(project)}</p>
              {(project.repoUrl || project.liveUrl) && (
                <p className="mt-6 flex flex-wrap gap-3">
                  {links?.map(
                    ({ text, url }) =>
                      url && (
                        <a key={text} href={url} target="_blank" rel="noopener" className="btn">
                          {text} on {host(url)}
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ),
                  )}
                </p>
              )}
              {project.image && (
                <img
                  src={project.image.url}
                  alt={project.image.alt}
                  width={project.image.width}
                  height={project.image.height}
                  className="mt-8 h-auto w-full rounded-md"
                />
              )}
              {project.bodyHtml && <Prose html={project.bodyHtml} className="mt-10" />}
            </>
          )}
        </div>
      </section>
    </Page>
  );
}
