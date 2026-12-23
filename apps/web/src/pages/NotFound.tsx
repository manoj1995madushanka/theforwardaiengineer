import { Link } from 'react-router';
import { H1, Page } from '../components/Page.js';

/** G3: the server has already answered 404. This page links to Home and Store. */
export function NotFound() {
  return (
    <Page title="Page not found">
      <section className="band">
        <div>
          <H1>Page not found</H1>
          <p className="mt-3.5">This page does not exist. It may have moved, or the address may have a typo.</p>
          <ul className="mt-6 flex flex-wrap gap-3">
            <li>
              <Link to="/" className="btn btn-fill">
                Go to Home
              </Link>
            </li>
            <li>
              <Link to="/store" className="btn">
                Open the store
              </Link>
            </li>
          </ul>
        </div>
      </section>
    </Page>
  );
}
