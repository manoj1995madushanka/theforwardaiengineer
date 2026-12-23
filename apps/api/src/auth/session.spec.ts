import { checkPassword, hashPassword } from './password.js';
import { issue, TTL, valid } from './session.js';

it('accepts a fresh token, rejects expired and forged ones', () => {
  const token = issue(0);
  expect(valid(token, 1000)).toBe(true);
  expect(valid(token, (TTL + 1) * 1000)).toBe(false);
  expect(valid('9999999999.forged')).toBe(false);
  expect(valid(undefined)).toBe(false);
});

it('checks the password', async () => {
  const hash = await hashPassword('a long password');
  expect(await checkPassword('a long password', hash)).toBe(true);
  expect(await checkPassword('another password', hash)).toBe(false);
  expect(await checkPassword('a long password', 'scrypt:broken')).toBe(false);
});
