import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

// No settings imported here: `npm run admin:hash` must work before a .env file exists.
const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

export const sameText = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** "scrypt:<salt>:<hash>", both base64url. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString('base64url')}:${(await scryptAsync(password, salt, 32)).toString('base64url')}`;
}

export async function checkPassword(password: string, stored: string) {
  const [, salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  return sameText((await scryptAsync(password, Buffer.from(salt, 'base64url'), 32)).toString('base64url'), hash);
}
