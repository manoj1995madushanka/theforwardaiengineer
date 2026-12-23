import { expect, test } from '@playwright/test';

test('G1: the header shows a tab only for sections with something published, then About', async ({ page }) => {
  await page.goto('/');
  // The seed publishes projects and nothing else, so Work shows and Store, Blog and Videos don't.
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link')).toHaveText(['Work', 'About']);
});

test('G5: the theme follows the system until the header button overrides it, and the choice is remembered', async ({
  page,
}) => {
  const dark = 'rgb(16, 18, 20)';
  const light = 'rgb(255, 255, 255)';
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/about');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  expect(await background()).toBe(dark);
  await page.emulateMedia({ colorScheme: 'light' });
  expect(await background()).toBe(light);

  await page.getByRole('button', { name: 'Switch to Dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await background()).toBe(dark);

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await background()).toBe(dark);
  await page.getByRole('button', { name: 'Switch to Light theme' }).click();
  expect(await background()).toBe(light);
});

test('G7: loading and error have their own text, and the error offers "Try again"', async ({ page }) => {
  let fail = true;
  await page.route('**/api/auth/me', async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    if (!fail) return route.fallback();
    return route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } });
  });
  await page.goto('/admin');
  await expect(page.getByRole('status')).toHaveText("Checking whether you're signed in");
  await expect(page.getByRole('alert')).toContainText("Couldn't check whether you're signed in.");
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByLabel('Password')).toBeVisible();
});
