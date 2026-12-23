import '@fontsource/barlow-semi-condensed/latin-700.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/overpass-mono/latin-400.css';
import './index.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { RequestError } from './api.js';
import { Layout } from './components/Layout.js';
import { About } from './pages/About.js';
import { Blog } from './pages/Blog.js';
import { Home } from './pages/Home.js';
import { Loading } from './components/States.js';
import { NotFound } from './pages/NotFound.js';
import { Post } from './pages/Post.js';
import { Project } from './pages/Project.js';
import { Store } from './pages/Store.js';
import { StoreItem } from './pages/StoreItem.js';
import { Videos } from './pages/Videos.js';
import { Work } from './pages/Work.js';

const Admin = lazy(() => import('./admin/Admin.js')); // its own chunk, so public pages never load it

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // A 4xx won't change on a second try; a network or server error might, once.
      retry: (failures, error) =>
        !(error instanceof RequestError && error.status >= 400 && error.status < 500) && failures < 1,
    },
  },
});

const router = createBrowserRouter([
  {
    Component: Layout,
    children: [
      { path: '/', Component: Home },
      { path: '/about', Component: About },
      { path: '/work', Component: Work },
      { path: '/work/:slug', Component: Project },
      { path: '/store', Component: Store },
      { path: '/store/:category', Component: Store },
      { path: '/store/:category/:slug', Component: StoreItem },
      { path: '/blog', Component: Blog },
      { path: '/blog/:slug', Component: Post },
      { path: '/videos', Component: Videos },
      {
        path: '/admin/*',
        element: (
          <Suspense
            fallback={
              <main className="band">
                <Loading>Loading the admin</Loading>
              </main>
            }
          >
            <Admin />
          </Suspense>
        ),
      },
      { path: '*', Component: NotFound },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
