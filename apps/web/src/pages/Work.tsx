import { useProjects } from '../api.js';
import { H1, Page } from '../components/Page.js';
import { ProjectList } from '../components/ProjectList.js';
import { Empty, Failed, Loading } from '../components/States.js';

/** W1: every published project, in the API's order: work first, then personal. */
export function Work() {
  const projects = useProjects();
  return (
    <Page title="Work">
      <section className="band">
        <div>
          <H1>Work</H1>
          <p className="mt-3">Features I led at work, and things I built on my own.</p>
          <div className="mt-6.5">
            {projects.isPending ? (
              <Loading>Loading my work</Loading>
            ) : projects.isError ? (
              <Failed retry={() => void projects.refetch()}>Couldn't load my work.</Failed>
            ) : !projects.data.length ? (
              <Empty>Nothing here yet. The projects I've worked on will appear here.</Empty>
            ) : (
              <ProjectList projects={projects.data} />
            )}
          </div>
        </div>
      </section>
    </Page>
  );
}
