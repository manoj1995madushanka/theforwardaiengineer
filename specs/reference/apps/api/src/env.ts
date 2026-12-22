import { existsSync } from 'node:fs';
import { z } from 'zod';

if (existsSync('.env')) process.loadEnvFile('.env');

const parsed = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(3000),
    DATABASE_URL: z.url(),
    DATABASE_SSL: z.stringbool().default(false),
    SITE_URL: z.url(),
    SESSION_SECRET: z.string().min(32),
    ADMIN_PASSWORD_HASH: z.string().startsWith('scrypt:'),
  })
  .safeParse(process.env);

if (!parsed.success) {
  console.error(`Fix these settings:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}
export const env = parsed.data;
