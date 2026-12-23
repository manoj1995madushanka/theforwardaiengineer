import AxeBuilder from '@axe-core/playwright';
import { type ConsoleMessage, expect, test } from '@playwright/test';
import { E2E_PASSWORD } from '../playwright.config.js';

// Checks every page must pass (G3, G4). Add each new route to this list.
for (const [path, status] of [
  ['/', 200],
  ['/about', 200],
  ['/admin', 200],
  ['/no-such-page', 404],
] as const)
  test(`G4: ${path}: status, heading, no sideways scroll, no accessibility errors in either theme, no console errors`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // Expected: the 404 status of the not-found page, and the 401 that tells /admin nobody is signed in.
    const expected = (m: ConsoleMessage) => m.text().includes('404') || m.location().url.endsWith('/api/auth/me');
    page.on('console', (m) => m.type() === 'error' && !expected(m) && errors.push(m.text()));
    expect((await page.goto(path))?.status()).toBe(status);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' }); // no colour transition mid-check
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations.map((v) => `${colorScheme} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    }
    expect(errors).toEqual([]);
  });

test('the title and focus follow client-side navigation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveTitle(/^About/);
  await expect(page.locator('title')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('the admin signs in', async ({ page }) => {
  await page.goto('/admin');
  await page.getByLabel('Password').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('output')).toHaveText('Signed in');
});
