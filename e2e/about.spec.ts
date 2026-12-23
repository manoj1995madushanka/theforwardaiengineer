import { profile } from '@portfolio/shared';
import { expect, test } from '@playwright/test';

test('A1: About shows the summary and every employer, newest first, with roles, dates and highlights', async ({
  page,
}) => {
  await page.goto('/about');
  const main = page.getByRole('main');
  await expect(main.getByText('Senior software engineer with 6+ years in enterprise software.')).toBeVisible();

  const jobs = main.getByRole('list', { name: 'Experience' });
  await expect(jobs.getByRole('heading', { level: 3 })).toHaveText([
    'Cloud Solutions International',
    'Mad Mobile',
    'HCL Tech',
    'Codegen',
  ]);
  for (const role of [
    'Senior Software Engineer, September 2025 to now',
    'Senior Software Engineer, April 2023 to August 2025',
    'Senior Software Engineer, January 2022 to April 2023',
    'Software Engineer, September 2020 to December 2021',
    'Associate Software Engineer, February 2020 to September 2020',
    'Intern Software Engineer, August 2019 to February 2020',
    'Rebuilt Java Swing screens as an Angular 6 web app',
  ])
    await expect(jobs.getByText(role, { exact: true })).toBeVisible();
});

test('A1: About shows both degrees, certifications, awards, skills and contact links', async ({ page }) => {
  await page.goto('/about');
  const main = page.getByRole('main');
  for (const text of [
    'MSc in Artificial Intelligence, in progress',
    'Sri Lanka Institute of Information Technology',
    'BSc in Computer Science, 2017 to 2020',
    'University of Colombo School of Computing',
    'AWS Certified Cloud Practitioner',
    'R3 Corda Certified Developer',
    'Winner, CodeGen Designathon (2020)',
    'Java, TypeScript, JavaScript, Python, Bash',
  ])
    await expect(main.getByText(text)).toBeVisible();
  await expect(main.getByRole('term')).toHaveText(['Languages', 'Frameworks', 'Data', 'Cloud', 'Testing']);
  await expect(main.getByRole('link', { name: 'Email' })).toHaveAttribute('href', /^mailto:.+@/);
  await expect(main.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', profile.links.linkedin);
  await expect(main.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', profile.links.github);
  for (const place of [main, page.getByRole('contentinfo')])
    await expect(place.getByRole('link', { name: 'YouTube' })).toHaveAttribute(
      'href',
      'https://www.youtube.com/@ItsManojBro',
    );
});

test('A2: "Download CV" appears only when profile.cv is set, and then serves a PDF', async ({ page, request }) => {
  const cv = profile.cv as string | null;
  for (const path of ['/', '/about']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const button = page.getByRole('link', { name: 'Download CV' });
    await expect(button).toHaveCount(cv ? 1 : 0);
    if (cv) await expect(button).toHaveAttribute('href', cv);
  }
  if (!cv) return;
  const res = await request.get(cv);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('application/pdf');
  expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
});
