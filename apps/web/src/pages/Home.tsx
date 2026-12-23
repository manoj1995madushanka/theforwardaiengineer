import { profile } from '@portfolio/shared';
import { Link } from 'react-router';
import { useSite } from '../api.js';
import { H1, Page } from '../components/Page.js';

/** H1: the headline and intro from profile.json, a link to Work and a CV download. The rest of Home comes in T12. */
export function Home() {
  const hasWork = useSite().data?.sections.includes('work');
  return (
    <Page>
      <section className="bg-sign px-gutter pt-[clamp(28px,5vw,64px)] pb-[clamp(28px,4vw,52px)] text-on-sign">
        <div className="mx-auto max-w-content">
          <H1 className="max-w-[15em]">{profile.headline}</H1>
          <p className="mt-[18px] max-w-[56ch] text-[18px] wide:text-[19px]">{profile.intro}</p>
          {(hasWork || profile.cv) && (
            <div className="mt-6.5 flex flex-wrap gap-3">
              {hasWork && (
                <Link to="/work" className="btn btn-fill">
                  See my work
                </Link>
              )}
              {profile.cv && (
                <a href={profile.cv} className="btn" download>
                  Download CV
                </a>
              )}
            </div>
          )}
        </div>
      </section>
    </Page>
  );
}
