import { freshDatabase } from './fresh-database.js';
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://portfolio:portfolio@localhost:5433/portfolio_test';
export default () => freshDatabase(TEST_DATABASE_URL);
