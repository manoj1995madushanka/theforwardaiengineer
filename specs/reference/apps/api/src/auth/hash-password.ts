import { text } from 'node:stream/consumers';
import { hashPassword } from './password.js';

// Prints the value for ADMIN_PASSWORD_HASH. Feed the password on stdin so it never appears on screen or in history:
//   read -rs PW && printf %s "$PW" | npm run -s admin:hash -w @portfolio/api; unset PW
const password = (await text(process.stdin)).replace(/\r?\n$/, '');
if (password.length < 12) {
  console.error('Use a password of at least 12 characters.');
  process.exit(1);
}
console.log(await hashPassword(password));
