import type { ProjectSummary } from '@portfolio/shared';
import { Link } from 'react-router';

/** "Mad Mobile. Java, ETL". Leaves out a missing stack, and calls a project with no employer personal. */
export const projectMeta = ({ org, stack }: ProjectSummary) =>
  [org ?? 'Personal project', stack.join(', ')].filter(Boolean).join('. ');

/** Two columns of projects (specs/4-design.md, "Project list"). */
export function ProjectList({ projects }: { projects: ProjectSummary[] }) {
  return (
    <ul aria-label="Projects" className="grid gap-x-12 wide:grid-cols-2">
      {projects.map((project) => (
        <li key={project.slug} className="border-t-[3px] border-ink pt-[18px] pb-[34px]">
          <h3>
            <Link to={`/work/${project.slug}`} className="text-ink no-underline hover:underline">
              {project.title}
            </Link>
          </h3>
          <p className="mt-2">{project.summary}</p>
          <p className="mt-2.5 text-[15px] text-muted">{projectMeta(project)}</p>
        </li>
      ))}
    </ul>
  );
}
