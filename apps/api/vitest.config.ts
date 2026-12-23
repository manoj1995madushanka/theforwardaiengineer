import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL } from './test/global-setup.js';
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    fileParallelism: false, // the files share one database
    globalSetup: './test/global-setup.ts',
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      SITE_URL: 'http://localhost:3000',
      SESSION_SECRET: 'test-secret-test-secret-test-secret',
      ADMIN_PASSWORD_HASH: 'scrypt:set-by:the-test',
    },
  },
});
