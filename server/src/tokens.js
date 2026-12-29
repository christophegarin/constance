import { newToken, hashToken } from './crypto.js';

/** Lien à usage unique. Le jeton est dans le fragment (#) : il n'est ni transmis au serveur ni journalisé. */
export async function issueToken(c, publicUrl, userId, purpose, hours) {
  const t = newToken();
  await c.query('DELETE FROM email_tokens WHERE user_id = $1 AND purpose = $2', [userId, purpose]);
  await c.query("INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1, $2, $3, now() + $4 * interval '1 hour')", [hashToken(t), userId, purpose, hours]);
  return purpose === 'mfa' ? t : `${publicUrl}/#${purpose === 'verify' ? 'confirmer' : 'motdepasse'}=${t}`;
}
