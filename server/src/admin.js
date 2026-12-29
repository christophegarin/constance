/**
 * Administration des comptes. Règle : aucune route d'ici ne lit un profil, une mesure, un praticien,
 * un vaccin ou un envoi individuel. Seuls des totaux sortent des tables de santé.
 * Un admin ne choisit ni ne voit jamais un mot de passe : le lien part à l'adresse du compte.
 */
import { KINDS } from '@constance/shared';
import { tx } from './db.js';

export function adminRoutes(r, { q, pool, mailer, emailToken, fail, obj, uuid, email, limit }) {
  const id = { schema: { params: obj({ id: uuid }) } };
  const log = (req, action, target, c = pool) => c.query('INSERT INTO admin_log (admin_email, action, target) VALUES ($1, $2, $3)', [req.user.email, action, target]);
  const target = async (req, { self = false } = {}) => {
    const [u] = await q('SELECT id, email, role, verified_at, suspended_at, totp_enabled_at FROM users WHERE id = $1', [req.params.id]);
    if (!u) fail(404, 'Ce compte est introuvable.');
    if (!self && u.id === req.user.id) fail(400, 'Un autre administrateur doit faire cette action sur votre compte.');
    return u;
  };
  const mail = async (req, p) => { try { await p; } catch (e) { req.log.error({ err: e.message }, 'envoi e-mail impossible'); fail(502, 'L’e-mail n’est pas parti. Vérifiez la configuration SMTP, puis utilisez « Envoyer un lien ».'); } };
  const invite = async (req, u) => mail(req, mailer.invite(u.email, await tx(pool, (c) => emailToken(c, u.id, 'invite', 7 * 24)), u.role === 'admin'));

  r.get('/api/admin/users', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { q: { type: 'string', maxLength: 100 }, page: { type: 'string', pattern: '^\\d{1,4}$' } } } } }, async (req) => {
    const like = `%${(req.query.q ?? '').toLowerCase().replace(/[\\%_]/g, '\\$&')}%`, page = Number(req.query.page ?? 0);
    const [{ n }] = await q('SELECT count(*)::int n FROM users WHERE email LIKE $1', [like]);
    const rows = await q(`SELECT u.id, u.email, u.role, u.created_at, u.verified_at, u.invited_at, u.suspended_at, u.totp_enabled_at, l.at, l.ip, l.client,
        (SELECT count(*)::int FROM sessions s WHERE s.user_id = u.id AND s.expires_at > now()) sessions
      FROM users u LEFT JOIN LATERAL (SELECT at, ip, client FROM logins WHERE user_id = u.id AND ok ORDER BY at DESC LIMIT 1) l ON true
      WHERE u.email LIKE $1 ORDER BY u.created_at DESC, u.id LIMIT 50 OFFSET $2`, [like, page * 50]);
    return { total: n, page, users: rows.map((u) => ({ id: u.id, email: u.email, role: u.role, createdAt: u.created_at, status: u.suspended_at ? 'suspended' : u.verified_at ? 'active' : 'pending', mfa: !!u.totp_enabled_at, sessions: u.sessions, lastLogin: u.at && { at: u.at, ip: u.ip, client: u.client }, self: u.id === req.user.id })) };
  });
  r.get('/api/admin/users/:id/logins', id, async (req) => { const u = await target(req, { self: true }); return q('SELECT at, ip, client, ok FROM logins WHERE user_id = $1 ORDER BY at DESC LIMIT 50', [u.id]); });
  r.post('/api/admin/users', { ...limit(60, '1 hour'), schema: { body: obj({ email, role: { enum: ['user', 'admin'] } }) } }, async (req, reply) => {
    const m = req.body.email.toLowerCase();
    const u = await tx(pool, async (c) => {
      await c.query('DELETE FROM users WHERE email = $1 AND verified_at IS NULL AND invited_at IS NULL', [m]);
      const { rows: [x] } = await c.query('INSERT INTO users (email, role, invited_at) VALUES ($1, $2, now()) ON CONFLICT DO NOTHING RETURNING id, email, role', [m, req.body.role]);
      if (x) await log(req, req.body.role === 'admin' ? 'Création d’un compte admin' : 'Création d’un compte', m, c); return x;
    });
    if (!u) fail(409, 'Un compte existe déjà avec cette adresse.');
    await invite(req, u); return reply.code(201).send({ ok: true });
  });
  /** Le mot de passe actuel reste valable jusqu'à ce que la personne en choisisse un autre. */
  r.post('/api/admin/users/:id/password', id, async (req) => {
    const u = await target(req, { self: true });
    if (!u.verified_at) await invite(req, u); else await mail(req, mailer.reset(u.email, await tx(pool, (c) => emailToken(c, u.id, 'reset', 1))));
    await log(req, 'Envoi d’un lien de mot de passe', u.email); return { ok: true };
  });
  r.post('/api/admin/users/:id/mfa-reset', id, async (req) => {
    const u = await target(req); if (!u.totp_enabled_at) fail(400, 'La double authentification n’est pas activée sur ce compte.');
    await tx(pool, async (c) => { await clearMfa(c, u.id); await c.query('DELETE FROM sessions WHERE user_id = $1', [u.id]); await log(req, 'Réinitialisation de la double authentification', u.email, c); });
    mailer.mfaReset(u.email).catch((e) => req.log.error({ err: e.message }, 'envoi e-mail impossible')); return { ok: true };
  });
  r.post('/api/admin/users/:id/suspend', { schema: { params: obj({ id: uuid }), body: obj({ on: { type: 'boolean' } }) } }, async (req) => {
    const u = await target(req);
    await tx(pool, async (c) => {
      await c.query('UPDATE users SET suspended_at = CASE WHEN $2 THEN now() END WHERE id = $1', [u.id, req.body.on]);
      if (req.body.on) await c.query('DELETE FROM sessions WHERE user_id = $1', [u.id]);
      await log(req, req.body.on ? 'Suspension' : 'Réactivation', u.email, c);
    }); return { ok: true };
  });
  r.post('/api/admin/users/:id/logout', id, async (req) => { const u = await target(req); await pool.query('DELETE FROM sessions WHERE user_id = $1', [u.id]); await log(req, 'Déconnexion de tous les appareils', u.email); return { ok: true }; });
  r.delete('/api/admin/users/:id', id, async (req) => { const u = await target(req); await tx(pool, async (c) => { await c.query('DELETE FROM users WHERE id = $1', [u.id]); await log(req, 'Suppression du compte', u.email, c); }); return { ok: true }; });
  r.get('/api/admin/log', async () => q('SELECT at, admin_email AS admin, action, target FROM admin_log ORDER BY id DESC LIMIT 200'));

  /** Statistiques : des totaux, jamais de ligne rattachée à une personne. */
  r.get('/api/admin/stats', async () => {
    const days = (table, col, where = 'true') => q(`SELECT to_char(d, 'YYYY-MM-DD') AS day, count(t.${col})::int n FROM generate_series(date_trunc('week', now()) - interval '25 weeks', date_trunc('week', now()), interval '1 week') d LEFT JOIN ${table} t ON t.${col} >= d AND t.${col} < d + interval '1 week' AND ${where} GROUP BY d ORDER BY d`);
    const [[t], [m], signups, measures, kinds, usage] = await Promise.all([
      q(`SELECT count(*) FILTER (WHERE role = 'user')::int users, count(*) FILTER (WHERE role = 'admin')::int admins, count(*) FILTER (WHERE role = 'user' AND verified_at IS NULL)::int pending,
          count(*) FILTER (WHERE role = 'user' AND totp_enabled_at IS NOT NULL)::int mfa,
          (SELECT count(DISTINCT l.user_id)::int FROM logins l JOIN users x ON x.id = l.user_id WHERE l.ok AND x.role = 'user' AND l.at > now() - interval '30 days') logged FROM users`),
      q("SELECT count(*)::int total, count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS month FROM measurements"),
      days('users', 'created_at', "t.role = 'user'"), days('measurements', 'created_at'),
      q('SELECT kind, count(*)::int n FROM measurements GROUP BY kind'),
      q("SELECT event, sum(n)::int n FROM usage_daily WHERE day > current_date - 30 GROUP BY event"),
    ]);
    const by = Object.fromEntries(kinds.map((x) => [x.kind, x.n]));
    return { accounts: t, measurements: m, signups, measures, kinds: KINDS.map((k) => ({ kind: k, n: by[k] ?? 0 })), usage: Object.fromEntries(usage.map((x) => [x.event, x.n])) };
  });
}
export async function clearMfa(c, userId) {
  await c.query('UPDATE users SET totp_secret = NULL, totp_enabled_at = NULL, totp_last_step = 0, mfa_fails = 0, mfa_fail_at = NULL WHERE id = $1', [userId]);
  await c.query('DELETE FROM recovery_codes WHERE user_id = $1', [userId]);
}
