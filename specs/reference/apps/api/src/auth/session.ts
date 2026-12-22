import { createHmac } from 'node:crypto';
import { env } from '../env.js';
import { sameText } from './password.js';

export const COOKIE = 'admin_session';
export const TTL = 60 * 60 * 24 * 7; // seconds: one week

const mac = (value: string) => createHmac('sha256', env.SESSION_SECRET).update(value).digest('base64url');

/** "<expiry>.<signature>". Changing SESSION_SECRET signs out every session. */
export const issue = (now = Date.now()) => {
  const expires = String(Math.floor(now / 1000) + TTL);
  return `${expires}.${mac(expires)}`;
};

export const valid = (token: string | undefined, now = Date.now()) => {
  const [expires, signature] = (token ?? '').split('.');
  return Boolean(expires && signature && sameText(signature, mac(expires)) && Number(expires) > now / 1000);
};
