import { defineConfig, devices } from '@playwright/test';
import { randomBytes, scryptSync } from 'node:crypto';

export const E2E_PASSWORD = 'e2e-password';
const salt = randomBytes(16);
const DATABASE_URL = process.env.E2E_DATABASE_URL ?? 'postgres://portfolio:portfolio@localhost:5433/portfolio_e2e';

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:3100', channel: process.env.PW_CHANNEL }, // PW_CHANNEL=chrome uses your installed Chrome
  projects: [
    {
      name: 'phone',
      testIgnore: /(admin|store|blog|videos)\.spec/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 740 } },
    },
    { name: 'desktop', testIgnore: /(admin|store|blog|videos)\.spec/, use: { ...devices['Desktop Chrome'] } },
    // These publish content, so they run after the tests above, which expect only the seed, and one after the other.
    // --project=<name> --no-deps runs one alone.
    {
      name: 'admin',
      testMatch: /admin\.spec/,
      dependencies: ['phone', 'desktop'],
      use: { ...devices['Desktop Chrome'] },
    },
    { name: 'store', testMatch: /store\.spec/, dependencies: ['admin'], use: { ...devices['Desktop Chrome'] } },
    { name: 'blog', testMatch: /blog\.spec/, dependencies: ['store'], use: { ...devices['Desktop Chrome'] } },
    { name: 'videos', testMatch: /videos\.spec/, dependencies: ['blog'], use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: `node apps/api/test/fresh-database.ts ${DATABASE_URL} && npm run db:migrate && npm run db:seed && npm start`,
    url: 'http://localhost:3100/api/health',
    env: {
      PORT: '3100',
      SITE_URL: 'http://localhost:3100',
      SESSION_SECRET: 'e2e-secret-e2e-secret-e2e-secret-',
      DATABASE_URL,
      // Same format as hashPassword() in apps/api/src/auth/session.ts
      ADMIN_PASSWORD_HASH: `scrypt:${salt.toString('base64url')}:${scryptSync(E2E_PASSWORD, salt, 32).toString('base64url')}`,
    },
  },
});
