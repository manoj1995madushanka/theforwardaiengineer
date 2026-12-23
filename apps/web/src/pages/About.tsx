import { profile } from '@portfolio/shared';
import { H1, Page } from '../components/Page.js';

/** "2025-09" → "September 2025"; null → "now". */
const month = (ym: string | null) =>
  ym === null
    ? 'now'
    : new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A1, simple version: everything from profile.json. T11 draws the experience as a line. */
export function About() {
  return (
    <Page title="About">
      <section className="band">
        <div className="grid gap-12 wide:grid-cols-[1.6fr_1fr]">
          <div>
            <H1>About</H1>
            <p className="mt-3.5">{profile.summary}</p>
            <h2 className="mt-10">Experience</h2>
            <ol className="mt-4 space-y-7">
              {profile.experience.map((job) => (
                <li key={job.company}>
                  <h3>{job.company}</h3>
                  <ul className="mt-1 text-muted">
                    {job.roles.map((role) => (
                      <li key={role.title}>
                        {role.title}, {month(role.from)} to {month(role.to)}
                      </li>
                    ))}
                  </ul>
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {job.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-8">
            <section>
              <h2>Get in touch</h2>
              <p className="mt-2.5">
                <a href={`mailto:${profile.email}`}>Email</a>, <a href={profile.links.linkedin}>LinkedIn</a>,{' '}
                <a href={profile.links.github}>GitHub</a>
              </p>
              {profile.cv && (
                <p className="mt-4">
                  <a href={profile.cv} className="btn btn-fill" download>
                    Download CV
                  </a>
                </p>
              )}
            </section>
            <section>
              <h2>Education</h2>
              <ul className="mt-2.5 space-y-3">
                {profile.education.map((e) => (
                  <li key={e.title}>
                    <b className="font-semibold">{e.title}</b>, {e.period.toLowerCase()}
                    <br />
                    {e.place}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h2>Certifications and awards</h2>
              <ul className="mt-2.5 space-y-1">
                {[...profile.certifications, ...profile.awards].map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
            <section>
              <h2>What I work with</h2>
              <dl className="mt-3 grid grid-cols-[120px_1fr] gap-x-4 gap-y-2">
                {profile.skills.map((s) => (
                  <div key={s.group} className="contents">
                    <dt className="font-semibold">{s.group}</dt>
                    <dd>{s.items.join(', ')}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      </section>
    </Page>
  );
}
