import { profile } from '@portfolio/shared';

type Job = (typeof profile.experience)[number];

/** "2019 to 2021", from the first role's start to the latest role's end. The profile lists the latest first. */
const years = ({ roles }: Job) => {
  const to = roles[0]!.to;
  return `${roles.at(-1)!.from.slice(0, 4)} to ${to === null ? 'now' : to.slice(0, 4)}`;
};

/**
 * H2: the career as one forward arrow (specs/4-design.md, "Career arrow"). The list is oldest first; below 820 px
 * the CSS stacks it from the bottom up, so the newest is on top. index.css draws the shaft, stops and head.
 */
export function CareerArrow() {
  return (
    <ol aria-label="Career" className="career">
      {profile.experience.toReversed().map((job) => (
        <li key={job.company} className={job.roles[0]!.to === null ? 'now' : undefined}>
          <b>{job.company}</b>
          <span>{years(job)}</span>
          <p>{job.tagline}</p>
        </li>
      ))}
      <li>
        <b>{profile.next.title}</b>
        <span>{profile.next.note}</span>
      </li>
    </ol>
  );
}
