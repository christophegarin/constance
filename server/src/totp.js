/** Codes à usage unique (RFC 6238, SHA-1, 6 chiffres, 30 s) et chiffrement de leur secret. */
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => randomBytes(20);
export function base32(buf) {
  let bits = 0, v = 0, out = '';
  for (const b of buf) { v = (v << 8) | b; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } v &= 0xff; }
  return bits ? out + B32[(v << (5 - bits)) & 31] : out;
}
export const stepAt = (t = Date.now()) => Math.floor(t / 30e3);
export function totp(secret, step) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', secret).update(c).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
/** Renvoie le pas accepté (tolérance de 30 s) ou null. */
export function matchStep(secret, code, now = stepAt()) {
  for (const s of [now, now - 1, now + 1]) if (timingSafeEqual(Buffer.from(totp(secret, s)), Buffer.from(code))) return s;
  return null;
}
export const newRecoveryCodes = () => Array.from({ length: 10 }, () => base32(randomBytes(10)).toLowerCase().replace(/(.{4})(?=.)/g, '$1-'));
export const cleanRecovery = (c) => c.toLowerCase().replace(/[^a-z2-7]/g, '');

export function createBox(appSecret) {
  const key = Buffer.from(hkdfSync('sha256', appSecret, 'constance', 'totp', 32));
  return {
    seal(buf) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv), d = Buffer.concat([c.update(buf), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]); },
    open(b) { const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return Buffer.concat([d.update(b.subarray(28)), d.final()]); },
  };
}
