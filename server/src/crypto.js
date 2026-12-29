import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const kdf = promisify(scrypt);
const N = 2 ** 17, r = 8, p = 1;
// Chaque calcul prend 128 Mo : on en limite deux à la fois pour borner la mémoire.
let running = 0; const queue = [];
async function derive(password, salt, n = N) {
  if (running >= 2) await new Promise((ok) => queue.push(ok)); else running++;
  try { return await kdf(password.normalize('NFKC'), salt, 32, { N: n, r, p, maxmem: 256 * n * r }); }
  finally { const next = queue.shift(); if (next) next(); else running--; }
}
export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt$${N}$${salt.toString('base64')}$${(await derive(password, salt)).toString('base64')}`;
}
const DUMMY = `scrypt$${N}$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(32).toString('base64')}`;
/** Sans hash (compte inconnu), fait le même travail pour ne pas révéler l'absence du compte. */
export async function verifyPassword(password, stored) {
  const [, n, salt, hash] = (stored || DUMMY).split('$');
  const ok = timingSafeEqual(await derive(password, Buffer.from(salt, 'base64'), Number(n)), Buffer.from(hash, 'base64'));
  return ok && !!stored;
}
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (t) => createHash('sha256').update(t).digest();
