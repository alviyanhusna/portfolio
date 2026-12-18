import { webcrypto } from 'node:crypto';

const password = process.argv[2];

if (!password) {
  console.error('Penggunaan: node scripts/hash-password.mjs "<password-admin>"');
  process.exit(1);
}

const iterations = 100000;
const saltBytes = webcrypto.getRandomValues(new Uint8Array(16));
const saltHex = Array.from(saltBytes, (b) => b.toString(16).padStart(2, '0')).join('');

const keyMaterial = await webcrypto.subtle.importKey(
  'raw',
  new TextEncoder().encode(password),
  'PBKDF2',
  false,
  ['deriveBits']
);

const derivedBits = await webcrypto.subtle.deriveBits(
  {
    name: 'PBKDF2',
    salt: saltBytes,
    iterations,
    hash: 'SHA-256',
  },
  keyMaterial,
  256
);

const hashHex = Array.from(new Uint8Array(derivedBits), (b) =>
  b.toString(16).padStart(2, '0')
).join('');

const sessionBytes = webcrypto.getRandomValues(new Uint8Array(32));
const sessionSecret = Array.from(sessionBytes, (b) =>
  b.toString(16).padStart(2, '0')
).join('');

console.log(`ADMIN_PASSWORD_HASH=pbkdf2$${iterations}$${saltHex}$${hashHex}`);
console.log(`SESSION_SECRET=${sessionSecret}`);
