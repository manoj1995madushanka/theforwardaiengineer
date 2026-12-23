import type { ProjectView } from '@portfolio/shared';
import { expect, type Page, test } from '@playwright/test';

// These read the six projects the seed publishes, so they run before the admin tests edit one.
const projects = (page: Page) => page.getByRole('list', { name: 'Projects' }).getByRole('listitem');

test('W1: /work lists the six seeded projects, work first, each with where it was and its stack', async ({ page }) => {
  await page.goto('/work');
  await expect(projects(page).getByRole('heading')).toHaveText([
    'React 19 inside an Angular 6 hospital app',
    'A data migration tool made 60% faster',
    'Email campaigns, from database design to launch',
    'One hospital referral, any branch',
    'Offer Tracker: which card saves the most?',
    'Shuttler: live van routes',
  ]);
  await expect(projects(page).nth(1)).toContainText('Reworked thread pooling and ETL steps');
  await expect(projects(page).nth(1).getByText('Mad Mobile. Java, ETL', { exact: true })).toBeVisible();
  // No stack recorded: only the employer. No employer: a personal project.
  await expect(projects(page).nth(3).getByText('Cloud Solutions International', { exact: true })).toBeVisible();
  await expect(projects(page).nth(5).getByText('Personal project. Next.js, Socket.IO', { exact: true })).toBeVisible();
});

test('W2: /work/offer-tracker shows its headings, technologies and repository link', async ({ page }) => {
  await page.goto('/work');
  await page.getByRole('link', { name: 'Offer Tracker: which card saves the most?' }).click();
  await expect(page).toHaveURL(/\/work\/offer-tracker$/);
  await expect(page).toHaveTitle('Offer Tracker: which card saves the most? | Manoj Madushanka');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('Offer Tracker: which card saves the most?');
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(['The problem', 'What I built', 'Result']);
  await expect(main.getByText('Personal project. React Native, Expo, TypeScript, Zustand')).toBeVisible();

  const repo = main.getByRole('link', { name: /^See the code on github\.com/ });
  await expect(repo).toHaveAttribute('href', 'https://github.com/manoj1995madushanka/offer-tracker');
  await expect(repo).toHaveAttribute('target', '_blank');
  await expect(repo).toHaveAttribute('rel', 'noopener');
  await expect(main.getByRole('link', { name: /^Open the live version/ })).toHaveCount(0); // it has none

  await main.getByRole('link', { name: 'All work' }).click();
  await expect(projects(page)).toHaveCount(6);
});

test('W2: a project page shows its photo and live link when it has them, and leaves out what is empty', async ({
  page,
}) => {
  const project: ProjectView = {
    slug: 'shuttler',
    title: 'Shuttler: live van routes',
    summary: 'Plans a pickup route.',
    kind: 'personal',
    org: null,
    stack: [],
    image: { url: '/favicon.svg', width: 1600, height: 900, alt: 'The route screen' },
    isFeatured: false,
    bodyHtml: null,
    repoUrl: null,
    liveUrl: 'https://www.example.com/shuttler',
  };
  await page.route('**/api/projects/shuttler', (route) => route.fulfill({ json: project }));
  await page.goto('/work/shuttler');
  const main = page.getByRole('main');
  await expect(main.getByRole('img', { name: 'The route screen' })).toBeVisible();
  const live = main.getByRole('link', { name: /^Open the live version on example\.com/ });
  await expect(live).toHaveAttribute('href', 'https://www.example.com/shuttler');
  await expect(main.getByText('Personal project', { exact: true })).toBeVisible();
  await expect(main.getByRole('link', { name: /^See the code/ })).toHaveCount(0);
  await expect(main.getByRole('heading', { level: 2 })).toHaveCount(0);
});

test('G2: the first HTML of the work pages already has their titles and descriptions', async ({ request }) => {
  const list = await (await request.get('/work')).text();
  expect(list).toContain('<title>Work | Manoj Madushanka</title>');
  expect(list).toContain('<meta name="description" content="Features I led at work, and things I built on my own.">');
  const one = await (await request.get('/work/shuttler')).text();
  expect(one).toContain('<title>Shuttler: live van routes | Manoj Madushanka</title>');
  expect(one).toContain('<meta name="description" content="Plans a pickup route, tracks the van live');
});

test('G3: an unknown project answers 404 with the not-found page', async ({ page }) => {
  expect((await page.goto('/work/no-such-project'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
});

test('G7: while loading and after an error the work pages say so, and "Try again" recovers', async ({ page }) => {
  for (const [path, loading, failed, ready] of [
    ['/work', 'Loading my work', "Couldn't load my work.", 'React 19 inside an Angular 6 hospital app'],
    ['/work/shuttler', 'Loading the project', "Couldn't load this project.", 'Shuttler: live van routes'],
  ] as const) {
    let fail = true;
    const api = path.replace('/work', '**/api/projects');
    await page.route(api, async (route) => {
      await new Promise((done) => setTimeout(done, 300));
      if (!fail) return route.fallback();
      return route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
    });
    await page.goto(path);
    await expect(page.getByRole('status').filter({ hasText: loading })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText(failed);
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: ready })).toBeVisible();
  }
});
