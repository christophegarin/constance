import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { METRICS, KINDS, REMINDERS, cleanSchedule, withDefaults, averageReadings, ageAt, kindsFor } from '@constance/shared';
import { tx } from './db.js';
import { hashPassword, verifyPassword, newToken, hashToken } from './crypto.js';
import { buildPdf, buildCsv } from './report.js';
import { issueToken } from './tokens.js';
import { base32, cleanRecovery, createBox, matchStep, newRecoveryCodes, newSecret } from './totp.js';
import { careRoutes } from './care.js';
import { adminRoutes, clearMfa } from './admin.js';

const SESSION_DAYS = 90, MAX_CHILDREN = 15;
const APP_ORIGINS = ['https://localhost']; // origine de l'app Android (Capacitor)

class HttpError extends Error { constructor(status, message) { super(message); this.statusCode = status; this.expose = true; } }
const fail = (s, m) => { throw new HttpError(s, m); };

const str = (min, max) => ({ type: 'string', minLength: min, maxLength: max });
const email = { type: 'string', format: 'email', maxLength: 254 }, password = str(12, 200), date = { type: 'string', format: 'date' };
const uuid = { type: 'string', format: 'uuid' }, token = { type: 'string', pattern: '^[A-Za-z0-9_-]{43}$' };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', additionalProperties: false, properties, required });
const person = { name: str(1, 80), sex: { enum: ['F', 'M'] }, birthDate: date, heightCm: { type: 'number', minimum: 40, maximum: 230 } };
const kindsSchema = { type: 'array', items: { enum: KINDS }, minItems: 1, maxItems: KINDS.length, uniqueItems: true };
const period = { kinds: kindsSchema, from: date, to: date, tz: str(1, 60) };

const profileOut = (r) => ({ id: r.id, isSelf: r.is_self, name: r.name, sex: r.sex, birthDate: r.birth_date, heightCm: r.height_cm, bpTarget: r.bp_target_sys ? { sys: r.bp_target_sys, dia: r.bp_target_dia } : null, bpSeriesStart: r.bp_series_start });
const measureOut = (r) => ({ id: r.id, kind: r.kind, value: r.value, value2: r.value2, readings: r.readings, measuredAt: r.measured_at.toISOString() });

export async function buildApp({ config, pool, mailer, logger = true }) {
  const app = Fastify({
    trustProxy: config.trustProxy, bodyLimit: 64 * 1024,
    // Les liens de confirmation utilisent un fragment (#), jamais transmis au serveur ni journalisé.
    logger: logger && { redact: ['req.headers.authorization', 'req.headers.cookie'] },
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });
  await app.register(cookie);
  await app.register(helmet, {
    contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:', 'blob:'], fontSrc: ["'self'", 'data:'], connectSrc: ["'self'"], objectSrc: ["'none'"], baseUri: ["'none'"], formAction: ["'self'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'cross-origin' }, referrerPolicy: { policy: 'no-referrer' },
  });
  await app.register(cors, { origin: APP_ORIGINS, methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'], allowedHeaders: ['content-type', 'authorization'], credentials: false, maxAge: 600 });
  await app.register(rateLimit, { global: true, max: 300, timeWindow: '1 minute', errorResponseBuilder: (_r, c) => new HttpError(c.statusCode, 'Trop de demandes. Patientez quelques minutes, puis réessayez.') });
  const limit = (max, timeWindow) => ({ config: { rateLimit: { max, timeWindow } } });

  app.setErrorHandler((e, req, reply) => {
    if (e.validation) return reply.code(400).send({ error: 'Vérifiez les informations saisies.', fields: e.validation.map((v) => v.instancePath || v.params?.missingProperty).filter(Boolean) });
    if (e.expose || e.statusCode < 500) return reply.code(e.statusCode).send({ error: e.expose ? e.message : 'Demande incorrecte.' });
    req.log.error(e); return reply.code(500).send({ error: 'Le serveur a rencontré un problème. Réessayez dans un instant.' });
  });
  app.addHook('onSend', async (req, reply) => { if (req.url.startsWith('/api/')) reply.header('cache-control', 'no-store'); });

  const q = async (sql, args) => (await pool.query(sql, args)).rows;
  const bearer = (req) => req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  const tokenOf = (req) => bearer(req) ?? req.cookies.session;
  // Protection CSRF : une requête d'écriture portée par le cookie doit venir du site lui-même.
  app.addHook('onRequest', async (req) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || bearer(req)) return;
    const o = req.headers.origin;
    if (o && o !== config.publicUrl && !(APP_ORIGINS.includes(o) && !req.cookies.session)) fail(403, 'Origine de la demande refusée. Vérifiez la variable PUBLIC_URL du serveur.');
  });
  const auth = async (req) => {
    const t = tokenOf(req); if (!t) fail(401, 'Connectez-vous pour continuer.');
    const [u] = await q('SELECT u.id, u.email, u.password_hash, u.doctor_email, u.role, u.totp_secret, u.totp_enabled_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now() AND u.suspended_at IS NULL', [hashToken(t)]);
    if (!u) fail(401, 'Votre session a expiré. Reconnectez-vous.');
    req.user = u;
  };
  const setCookie = (reply, t, days) => reply.setCookie('session', t, { path: '/', httpOnly: true, secure: config.secureCookie, sameSite: 'strict', maxAge: days * 86400 });
  const checkBirth = (d) => { const a = ageAt(d); if (!(a >= 0 && a <= 120)) fail(400, 'Vérifiez la date de naissance.'); return a; };
  const emailToken = (c, userId, purpose, hours) => issueToken(c, config.publicUrl, userId, purpose, hours);
  const box = createBox(config.appSecret);
  const count = (req, event) => { pool.query('INSERT INTO usage_daily VALUES (current_date, $1, 1) ON CONFLICT (day, event) DO UPDATE SET n = usage_daily.n + 1', [event]).catch((e) => req.log.error({ err: e.message }, 'compteur')); };
  // Sans attendre : la durée de la réponse ne doit pas révéler si le compte existe.
  const journal = (req, userId, ok) => { pool.query('INSERT INTO logins (user_id, ip, client, ok) VALUES ($1, $2, $3, $4)', [userId, req.ip, req.body.client, ok]).catch((e) => req.log.error({ err: e.message }, 'journal de connexion')); };
  const openSession = async (req, reply, userId) => {
    const t = newToken(), app = req.body.client === 'app';
    await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + $3 * interval '1 day')", [hashToken(t), userId, SESSION_DAYS]);
    journal(req, userId, true); count(req, app ? 'login_app' : 'login_web');
    if (app) return { token: t };
    setCookie(reply, t, SESSION_DAYS); return { ok: true };
  };
  /** Code à 6 chiffres (chacun ne sert qu'une fois) ou code de secours. Bloque 15 minutes après 10 échecs. */
  const checkMfa = async (userId, input) => tx(pool, async (c) => {
    const { rows: [u] } = await c.query("SELECT totp_secret, totp_last_step, mfa_fails, mfa_fail_at > now() - interval '15 minutes' AS recent FROM users WHERE id = $1 FOR UPDATE", [userId]);
    if (!u?.totp_secret) return 'bad';
    if (u.recent && u.mfa_fails >= 10) return 'locked';
    const code = input.replace(/\s/g, ''); let ok = false;
    if (/^\d{6}$/.test(code)) {
      const step = matchStep(box.open(u.totp_secret), code);
      if (step !== null && step > Number(u.totp_last_step)) { ok = true; await c.query('UPDATE users SET totp_last_step = $2 WHERE id = $1', [userId, step]); }
    } else ok = (await c.query('DELETE FROM recovery_codes WHERE user_id = $1 AND code_hash = $2', [userId, hashToken(cleanRecovery(code))])).rowCount === 1;
    if (ok) await c.query('UPDATE users SET mfa_fails = 0, mfa_fail_at = NULL WHERE id = $1', [userId]);
    else await c.query('UPDATE users SET mfa_fails = $2, mfa_fail_at = now() WHERE id = $1', [userId, u.recent ? u.mfa_fails + 1 : 1]);
    return ok ? 'ok' : 'bad';
  });
  const needMfa = async (userId, code) => { const r = await checkMfa(userId, code); if (r === 'locked') fail(429, 'Trop d’essais. Patientez 15 minutes.'); if (r !== 'ok') fail(400, 'Ce code est incorrect ou a déjà servi.'); };
  // Envois hors de la réponse : le délai ne doit pas révéler si un compte existe.
  const background = (req, p) => { p.catch((e) => req.log.error({ err: e.message }, 'envoi e-mail impossible')); };

  app.get('/api/health', async () => { await pool.query('SELECT 1'); return { ok: true }; });
  app.get('/api/config', async () => ({ app: 'constance', signupOpen: config.signupOpen, operator: config.operator, source: config.sourceUrl }));

  /* Comptes */
  app.post('/api/auth/signup', { ...limit(10, '1 hour'), schema: { body: obj({ email, password, consent: { const: true }, ...person }) } }, async (req, reply) => {
    if (!config.signupOpen) fail(403, 'Les inscriptions sont fermées sur ce serveur.');
    const b = req.body, mail = b.email.toLowerCase(), age = checkBirth(b.birthDate);
    if (age < 15) fail(400, 'Avant 15 ans, un parent crée le profil depuis son propre compte.');
    const hash = await hashPassword(b.password);
    const link = await tx(pool, async (c) => {
      // Une inscription jamais confirmée est remplacée : l'adresse n'appartient à personne tant qu'elle n'est pas prouvée.
      await c.query('DELETE FROM users WHERE email = $1 AND verified_at IS NULL AND invited_at IS NULL', [mail]);
      const { rows: [u] } = await c.query('INSERT INTO users (email, password_hash, consent_at) VALUES ($1, $2, now()) ON CONFLICT DO NOTHING RETURNING id', [mail, hash]);
      if (!u) return null;
      await c.query('INSERT INTO profiles (user_id, is_self, name, sex, birth_date, height_cm) VALUES ($1, true, $2, $3, $4, $5)', [u.id, b.name.trim() || 'Moi', b.sex, b.birthDate, b.heightCm]);
      return emailToken(c, u.id, 'verify', 24);
    });
    background(req, link ? mailer.verify(mail, link) : mailer.exists(mail, config.publicUrl));
    return reply.code(202).send({ ok: true });
  });
  app.post('/api/auth/verify', { ...limit(20, '1 hour'), schema: { body: obj({ token }) } }, async (req) => {
    const ok = await tx(pool, async (c) => {
      const { rows: [t] } = await c.query("DELETE FROM email_tokens WHERE token_hash = $1 AND purpose = 'verify' AND expires_at > now() RETURNING user_id", [hashToken(req.body.token)]);
      return t && (await c.query('UPDATE users SET verified_at = coalesce(verified_at, now()) WHERE id = $1', [t.user_id])).rowCount;
    });
    if (!ok) fail(400, 'Ce lien a expiré ou a déjà servi. Connectez-vous, ou recommencez l’inscription.');
    return { ok: true };
  });
  app.post('/api/auth/login', { config: { rateLimit: { max: 10, timeWindow: '5 minutes' } }, schema: { body: obj({ email, password: str(1, 200), client: { enum: ['web', 'app'] } }) } }, async (req, reply) => {
    const [u] = await q('SELECT id, email, password_hash, verified_at, suspended_at, totp_enabled_at FROM users WHERE email = $1', [req.body.email.toLowerCase()]);
    if (!(await verifyPassword(req.body.password, u?.password_hash))) { if (u) journal(req, u.id, false); fail(401, 'E-mail ou mot de passe incorrect.'); }
    if (u.suspended_at) fail(403, 'Ce compte est suspendu. Contactez l’administrateur du site.');
    if (!u.verified_at) {
      const link = await tx(pool, (c) => emailToken(c, u.id, 'verify', 24)); background(req, mailer.verify(u.email, link));
      fail(403, 'Confirmez d’abord votre adresse : un nouveau lien vient de vous être envoyé.');
    }
    if (u.totp_enabled_at) return { mfa: await tx(pool, (c) => emailToken(c, u.id, 'mfa', 1 / 6)) };
    return openSession(req, reply, u.id);
  });
  app.post('/api/auth/mfa', { ...limit(20, '5 minutes'), schema: { body: obj({ ticket: token, code: str(6, 40), client: { enum: ['web', 'app'] } }) } }, async (req, reply) => {
    const [t] = await q("SELECT t.user_id FROM email_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = $1 AND t.purpose = 'mfa' AND t.expires_at > now() AND u.suspended_at IS NULL", [hashToken(req.body.ticket)]);
    if (!t) fail(401, 'Cette connexion a expiré. Recommencez avec votre mot de passe.');
    const r = await checkMfa(t.user_id, req.body.code);
    if (r === 'locked') fail(429, 'Trop d’essais. Patientez 15 minutes.');
    if (r !== 'ok') { journal(req, t.user_id, false); fail(400, 'Ce code est incorrect ou a déjà servi.'); }
    if (!(await pool.query('DELETE FROM email_tokens WHERE token_hash = $1', [hashToken(req.body.ticket)])).rowCount) fail(401, 'Cette connexion a expiré. Recommencez avec votre mot de passe.');
    return openSession(req, reply, t.user_id);
  });
  app.post('/api/auth/logout', async (req, reply) => {
    const t = tokenOf(req); if (t) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(t)]);
    reply.clearCookie('session', { path: '/' }); return { ok: true };
  });
  app.post('/api/auth/forgot', { ...limit(5, '1 hour'), schema: { body: obj({ email }) } }, async (req, reply) => {
    const [u] = await q('SELECT id, email FROM users WHERE email = $1 AND (verified_at IS NOT NULL OR invited_at IS NOT NULL) AND suspended_at IS NULL', [req.body.email.toLowerCase()]);
    if (u) background(req, tx(pool, (c) => emailToken(c, u.id, 'reset', 1)).then((l) => mailer.reset(u.email, l)));
    return reply.code(202).send({ ok: true });
  });
  app.post('/api/auth/reset', { ...limit(10, '1 hour'), schema: { body: obj({ token, password }) } }, async (req) => {
    const hash = await hashPassword(req.body.password);
    const ok = await tx(pool, async (c) => {
      const { rows: [t] } = await c.query("DELETE FROM email_tokens WHERE token_hash = $1 AND purpose IN ('reset', 'invite') AND expires_at > now() RETURNING user_id", [hashToken(req.body.token)]);
      if (!t) return false;
      await c.query('UPDATE users SET password_hash = $2, verified_at = coalesce(verified_at, now()) WHERE id = $1', [t.user_id, hash]);
      await c.query('DELETE FROM sessions WHERE user_id = $1', [t.user_id]);
      await c.query('DELETE FROM email_tokens WHERE user_id = $1', [t.user_id]); return true;
    });
    if (!ok) fail(400, 'Ce lien a expiré ou a déjà servi. Demandez-en un nouveau.');
    return { ok: true };
  });

  /* Tout ce qui suit exige une session */
  await app.register(async (r) => {
    r.addHook('onRequest', auth);
    r.get('/api/me', async (req) => ({
      email: req.user.email, doctorEmail: req.user.doctor_email, role: req.user.role, mfa: !!req.user.totp_enabled_at,
      profiles: (await q('SELECT * FROM profiles WHERE user_id = $1 ORDER BY is_self DESC, created_at', [req.user.id])).map(profileOut),
    }));
    r.post('/api/me/password', { ...limit(10, '1 hour'), schema: { body: obj({ current: str(1, 200), password }) } }, async (req) => {
      if (!(await verifyPassword(req.body.current, req.user.password_hash))) fail(400, 'Le mot de passe actuel est incorrect.');
      const hash = await hashPassword(req.body.password);
      await tx(pool, async (c) => {
        await c.query('UPDATE users SET password_hash = $2 WHERE id = $1', [req.user.id, hash]);
        await c.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [req.user.id, hashToken(tokenOf(req))]);
      });
      return { ok: true };
    });
    r.post('/api/me/delete', { ...limit(10, '1 hour'), schema: { body: obj({ password: str(1, 200) }) } }, async (req, reply) => {
      if (!(await verifyPassword(req.body.password, req.user.password_hash))) fail(400, 'Le mot de passe est incorrect.');
      await pool.query('DELETE FROM users WHERE id = $1', [req.user.id]);
      reply.clearCookie('session', { path: '/' }); return { ok: true };
    });

    /* Connexions du compte */
    r.get('/api/me/logins', async (req) => q('SELECT at, ip, client, ok FROM logins WHERE user_id = $1 ORDER BY at DESC, id DESC LIMIT 30', [req.user.id]));
    r.post('/api/me/logout-others', async (req) => ({ closed: (await pool.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [req.user.id, hashToken(tokenOf(req))])).rowCount }));

    /* Double authentification */
    const pwd = async (req) => { if (!(await verifyPassword(req.body.password, req.user.password_hash))) fail(400, 'Le mot de passe est incorrect.'); };
    r.post('/api/me/mfa/setup', { ...limit(20, '1 hour'), schema: { body: obj({ password: str(1, 200) }) } }, async (req) => {
      await pwd(req); if (req.user.totp_enabled_at) fail(400, 'La double authentification est déjà active.');
      const s = newSecret(); await pool.query('UPDATE users SET totp_secret = $2, totp_last_step = 0 WHERE id = $1 AND totp_enabled_at IS NULL', [req.user.id, box.seal(s)]);
      const key = base32(s); return { key, uri: `otpauth://totp/${encodeURIComponent(`Constance:${req.user.email}`)}?secret=${key}&issuer=Constance` };
    });
    r.post('/api/me/mfa/enable', { ...limit(20, '1 hour'), schema: { body: obj({ code: str(6, 10) }) } }, async (req) => {
      if (req.user.totp_enabled_at || !req.user.totp_secret) fail(400, 'Recommencez l’activation.');
      await needMfa(req.user.id, req.body.code); const codes = newRecoveryCodes();
      await tx(pool, async (c) => {
        await c.query('UPDATE users SET totp_enabled_at = now() WHERE id = $1', [req.user.id]); await c.query('DELETE FROM recovery_codes WHERE user_id = $1', [req.user.id]);
        for (const x of codes) await c.query('INSERT INTO recovery_codes VALUES ($1, $2)', [req.user.id, hashToken(cleanRecovery(x))]);
        await c.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [req.user.id, hashToken(tokenOf(req))]);
      }); return { codes };
    });
    r.post('/api/me/mfa/disable', { ...limit(20, '1 hour'), schema: { body: obj({ password: str(1, 200), code: str(6, 40) }) } }, async (req) => {
      if (req.user.role === 'admin') fail(403, 'La double authentification est obligatoire pour les administrateurs.');
      await pwd(req); if (!req.user.totp_enabled_at) fail(400, 'La double authentification n’est pas active.');
      await needMfa(req.user.id, req.body.code); await tx(pool, (c) => clearMfa(c, req.user.id)); return { ok: true };
    });
  });

  await app.register(async (r) => {
    r.addHook('onRequest', auth);
    r.addHook('onRequest', async (req) => { if (req.user.role !== 'admin') fail(404, 'Page introuvable.'); if (!req.user.totp_enabled_at) fail(403, 'Activez d’abord la double authentification dans « Mon compte ».'); });
    adminRoutes(r, { q, pool, mailer, emailToken, fail, obj, uuid, email, limit });
  });

  /* Carnet de santé : jamais accessible à un compte admin */
  await app.register(async (r) => {
    r.addHook('onRequest', auth);
    r.addHook('onRequest', async (req) => { if (req.user.role !== 'user') fail(403, 'Un compte administrateur n’a pas de carnet de santé.'); });
    const own = async (req) => {
      const [p] = await q('SELECT * FROM profiles WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
      if (!p) fail(404, 'Ce profil est introuvable.'); return profileOut(p);
    };
    const id = { params: obj({ id: uuid }) };
    const care = careRoutes(r, { q, own, fail, obj, str, date, uuid });

    /* Profils */
    /** Compte créé par un admin : la personne donne elle-même son accord et ses informations. */
    r.post('/api/me/profile', { schema: { body: obj({ ...person, consent: { const: true } }) } }, async (req, reply) => {
      const b = req.body; if (checkBirth(b.birthDate) < 15) fail(400, 'Avant 15 ans, un parent crée le profil depuis son propre compte.');
      if (!b.name.trim()) fail(400, 'Indiquez un nom.');
      const p = await tx(pool, async (c) => {
        const { rows: [x] } = await c.query('INSERT INTO profiles (user_id, is_self, name, sex, birth_date, height_cm) VALUES ($1, true, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING *', [req.user.id, b.name.trim(), b.sex, b.birthDate, b.heightCm]);
        if (x) await c.query('UPDATE users SET consent_at = now() WHERE id = $1', [req.user.id]); return x;
      });
      if (!p) fail(409, 'Votre profil existe déjà.'); return reply.code(201).send(profileOut(p));
    });
    r.post('/api/profiles', { schema: { body: obj({ ...person, guardian: { const: true } }) } }, async (req, reply) => {
      const b = req.body; if (checkBirth(b.birthDate) >= 18) fail(400, 'Ce profil est réservé aux moins de 18 ans.');
      if (!b.name.trim()) fail(400, 'Indiquez un prénom.');
      const [self] = await q('SELECT birth_date FROM profiles WHERE user_id = $1 AND is_self', [req.user.id]);
      if (!self || ageAt(self.birth_date) < 18) fail(403, 'Seul un compte adulte peut ajouter un enfant.');
      const p = await tx(pool, async (c) => {
        await c.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
        if ((await c.query('SELECT count(*)::int n FROM profiles WHERE user_id = $1 AND NOT is_self', [req.user.id])).rows[0].n >= MAX_CHILDREN) fail(400, 'Nombre maximal de profils atteint.');
        const { rows: [x] } = await c.query('INSERT INTO profiles (user_id, name, sex, birth_date, height_cm, guardian_at) VALUES ($1, $2, $3, $4, $5, now()) RETURNING *', [req.user.id, b.name.trim(), b.sex, b.birthDate, b.heightCm]);
        await c.query("INSERT INTO measurements (profile_id, kind, value, measured_at) VALUES ($1, 'taille', $2, now())", [x.id, b.heightCm]); return x;
      });
      return reply.code(201).send(profileOut(p));
    });
    r.patch('/api/profiles/:id', { schema: { ...id, body: { ...obj({ ...person, bpTarget: { anyOf: [obj({ sys: { type: 'integer', minimum: 100, maximum: 170 }, dia: { type: 'integer', minimum: 55, maximum: 105 }, fixedByDoctor: { const: true } }), { type: 'null' }] }, bpSeriesStart: { anyOf: [date, { type: 'null' }] } }, []), minProperties: 1 } } }, async (req) => {
      const p = await own(req), b = req.body;
      if (b.birthDate) { const a = checkBirth(b.birthDate); if (p.isSelf ? a < 15 : a >= 18 && ageAt(p.birthDate) < 18) fail(400, 'Vérifiez la date de naissance.'); }
      if (b.name !== undefined && !b.name.trim()) fail(400, 'Indiquez un nom.');
      if (b.bpTarget && ageAt(b.birthDate ?? p.birthDate) < 18) fail(400, 'L’objectif de tension est réservé aux adultes.');
      if (b.bpTarget && b.bpTarget.sys - b.bpTarget.dia < 20) fail(400, 'Vérifiez l’objectif : la systolique doit dépasser nettement la diastolique.');
      const n = { ...p, ...b }, g = n.bpTarget;
      const [x] = await q('UPDATE profiles SET name = $2, sex = $3, birth_date = $4, height_cm = $5, bp_series_start = $6, bp_target_sys = $7, bp_target_dia = $8, bp_target_ack_at = CASE WHEN $7::smallint IS NULL THEN NULL WHEN $9 THEN now() ELSE bp_target_ack_at END WHERE id = $1 RETURNING *', [p.id, n.name.trim(), n.sex, n.birthDate, n.heightCm, n.bpSeriesStart, g?.sys ?? null, g?.dia ?? null, !!b.bpTarget]);
      return profileOut(x);
    });
    r.delete('/api/profiles/:id', { schema: id }, async (req) => {
      const p = await own(req); if (p.isSelf) fail(400, 'Pour effacer votre propre profil, supprimez votre compte.');
      await pool.query('DELETE FROM profiles WHERE id = $1', [p.id]); return { ok: true };
    });

    /* Mesures */
    const load = async (pid) => (await q('SELECT * FROM measurements WHERE profile_id = $1 ORDER BY measured_at, created_at', [pid])).map(measureOut);
    r.get('/api/profiles/:id/measurements', { schema: id }, async (req) => load((await own(req)).id));
    const reading = { type: 'array', minItems: 3, maxItems: 3, items: [{ type: 'integer', minimum: 60, maximum: 280 }, { type: 'integer', minimum: 30, maximum: 180 }, { type: ['integer', 'null'], minimum: 25, maximum: 250 }] };
    r.post('/api/profiles/:id/measurements', { schema: { ...id, body: obj({ kind: { enum: KINDS }, value: { type: 'number' }, readings: { type: 'array', minItems: 3, maxItems: 3, items: reading }, measuredAt: { type: 'string', format: 'date-time' } }, ['kind', 'measuredAt']) } }, async (req, reply) => {
      const p = await own(req), { kind, value, readings, measuredAt } = req.body, M = METRICS[kind], when = new Date(measuredAt);
      if (when > Date.now() + 5 * 60e3 || when < new Date(p.birthDate)) fail(400, 'Vérifiez la date de la mesure.');
      if (!kindsFor(p).includes(kind)) fail(400, 'Cette constante n’est pas suivie pour ce profil.');
      const rows = [];
      if (kind === 'ta') {
        if (!readings || value !== undefined) fail(400, 'La tension demande trois prises.');
        if (readings.some(([s, d]) => s <= d)) fail(400, 'La systolique doit être plus grande que la diastolique.');
        const a = averageReadings(readings);
        rows.push(['ta', a.value, a.value2, JSON.stringify(readings)]); if (a.pulse) rows.push(['fc', a.pulse, null, null]);
      } else {
        if (value === undefined || readings) fail(400, 'Indiquez une valeur.');
        if (!(value >= M.min && value <= M.max)) fail(400, `Entrez une valeur entre ${String(M.min).replace('.', ',')} et ${M.max} ${M.unit}.`);
        rows.push([kind, value, null, null]);
      }
      const out = await tx(pool, async (c) => {
        const res = [];
        for (const x of rows) res.push((await c.query('INSERT INTO measurements (profile_id, kind, value, value2, readings, measured_at) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *', [p.id, ...x, when])).rows[0]);
        if (kind === 'taille') await c.query("UPDATE profiles SET height_cm = (SELECT value FROM measurements WHERE profile_id = $1 AND kind = 'taille' ORDER BY measured_at DESC LIMIT 1) WHERE id = $1", [p.id]);
        return res;
      });
      return reply.code(201).send(out.map(measureOut));
    });
    r.delete('/api/measurements/:id', { schema: id }, async (req) => {
      const [m] = await q('DELETE FROM measurements m USING profiles p WHERE m.id = $1 AND p.id = m.profile_id AND p.user_id = $2 RETURNING m.kind, m.profile_id', [req.params.id, req.user.id]);
      if (!m) fail(404, 'Cette mesure est introuvable.');
      if (m.kind === 'taille') await pool.query("UPDATE profiles SET height_cm = coalesce((SELECT value FROM measurements WHERE profile_id = $1 AND kind = 'taille' ORDER BY measured_at DESC LIMIT 1), height_cm) WHERE id = $1", [m.profile_id]);
      return { ok: true };
    });

    /* Rappels */
    const reminders = async (p, createdAt) => withDefaults(p, createdAt.toISOString().slice(0, 10), await q('SELECT kind, enabled, schedule FROM reminders WHERE profile_id = $1', [p.id]));
    r.get('/api/reminders', async (req) => {
      const out = [];
      for (const x of await q('SELECT * FROM profiles WHERE user_id = $1 ORDER BY created_at', [req.user.id])) out.push(...(await reminders(profileOut(x), x.created_at)).map((m) => ({ profileId: x.id, ...m })));
      return out;
    });
    r.put('/api/profiles/:id/reminders/:kind', { schema: { params: obj({ id: uuid, kind: { enum: Object.keys(REMINDERS) } }), body: obj({ enabled: { type: 'boolean' }, schedule: { type: 'object' } }) } }, async (req) => {
      const p = await own(req), s = cleanSchedule(req.params.kind, req.body.schedule); if (!s) fail(400, 'Vérifiez l’horaire du rappel.');
      await pool.query('INSERT INTO reminders VALUES ($1, $2, $3, $4) ON CONFLICT (profile_id, kind) DO UPDATE SET enabled = $3, schedule = $4', [p.id, req.params.kind, req.body.enabled, s]);
      return { ok: true };
    });

    /* Exports et envoi au médecin */
    const report = async (req) => {
      const p = await own(req), { kinds, from, to, tz } = req.body;
      if (from > to) fail(400, 'La date de début doit précéder la date de fin.');
      try { new Intl.DateTimeFormat('fr', { timeZone: tz }); } catch { fail(400, 'Fuseau horaire inconnu.'); }
      const local = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: tz }), all = await load(p.id);
      const measurements = all.filter((m) => kinds.includes(m.kind) && local(m.measuredAt) >= from && local(m.measuredAt) <= to);
      if (!measurements.length) fail(400, 'Aucune mesure sur cette période pour les constantes choisies.');
      return { profile: p, measurements, heights: all.filter((m) => m.kind === 'taille'), kinds: KINDS.filter((k) => kinds.includes(k)), from, to, tz };
    };
    const filename = (d, ext) => `releve-${d.from}-${d.to}.${ext}`;
    r.post('/api/profiles/:id/export', { ...limit(30, '10 minutes'), schema: { ...id, body: obj({ ...period, format: { enum: ['pdf', 'csv'] } }) } }, async (req, reply) => {
      const d = await report(req), f = req.body.format, body = f === 'pdf' ? await buildPdf(d) : buildCsv(d); count(req, f);
      return reply.type(f === 'pdf' ? 'application/pdf' : 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="${filename(d, f)}"`).send(body);
    });
    r.post('/api/profiles/:id/share', { ...limit(20, '1 hour'), schema: { ...id, body: obj({ ...period, email, message: str(0, 1000), copy: { type: 'boolean' } }) } }, async (req) => {
      const d = await report(req), to = req.body.email.toLowerCase(), pdf = await buildPdf(d);
      // Réserve la place avant l'envoi : deux demandes simultanées ne dépassent pas la limite.
      const share = await tx(pool, async (c) => {
        await c.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
        const { rows: [{ n }] } = await c.query("SELECT count(*)::int n FROM shares WHERE user_id = $1 AND sent_at > now() - interval '1 day'", [req.user.id]);
        if (n >= config.dailyShares) fail(429, `Vous avez atteint la limite de ${config.dailyShares} envois par jour.`);
        return (await c.query('INSERT INTO shares (user_id, profile_id, recipient, kinds, from_date, to_date) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id', [req.user.id, d.profile.id, to, d.kinds, d.from, d.to])).rows[0].id;
      });
      try {
        await mailer.share({ to, replyTo: req.user.email, cc: req.body.copy ? req.user.email : undefined, name: d.profile.name, message: req.body.message.trim(), pdf, filename: filename(d, 'pdf') });
      } catch (e) {
        await pool.query('DELETE FROM shares WHERE id = $1', [share]); req.log.error({ err: e.message }, 'envoi au médecin impossible');
        fail(502, 'L’e-mail n’est pas parti. Vérifiez l’adresse et réessayez, ou téléchargez le PDF.');
      }
      await pool.query('UPDATE users SET doctor_email = $2 WHERE id = $1', [req.user.id, to]); count(req, 'share'); return { ok: true };
    });
    r.get('/api/shares', async (req) => (await q('SELECT s.id, s.recipient, s.kinds, s.from_date, s.to_date, s.sent_at, p.name FROM shares s LEFT JOIN profiles p ON p.id = s.profile_id WHERE s.user_id = $1 ORDER BY s.sent_at DESC LIMIT 50', [req.user.id]))
      .map((s) => ({ id: s.id, recipient: s.recipient, kinds: s.kinds, from: s.from_date, to: s.to_date, sentAt: s.sent_at, name: s.name })));
    /** Portabilité (RGPD, art. 20) : toutes les données du compte en JSON. */
    r.get('/api/me/export', { ...limit(10, '1 hour') }, async (req, reply) => {
      const ps = (await q('SELECT * FROM profiles WHERE user_id = $1', [req.user.id])).map(profileOut), profiles = [];
      for (const p of ps) profiles.push({ ...p, ...(await care.all(p.id)), measurements: await load(p.id), reminders: await q('SELECT kind, enabled, schedule FROM reminders WHERE profile_id = $1', [p.id]) });
      reply.header('content-disposition', 'attachment; filename="constance-export.json"');
      return { exportedAt: new Date().toISOString(), email: req.user.email, doctorEmail: req.user.doctor_email, profiles, shares: await q('SELECT recipient, kinds, from_date, to_date, sent_at FROM shares WHERE user_id = $1', [req.user.id]), logins: await q('SELECT at, ip, client, ok FROM logins WHERE user_id = $1 ORDER BY at', [req.user.id]) };
    });
  });

  const dist = fileURLToPath(new URL('../../web/dist', import.meta.url));
  if (existsSync(dist)) await app.register(fastifyStatic, { root: dist, setHeaders: (reply, path) => reply.header('cache-control', path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache') });
  return app;
}

/** Purge des sessions, liens et inscriptions jamais confirmées. */
export const cleanup = (pool) => pool.query("DELETE FROM sessions WHERE expires_at < now(); DELETE FROM email_tokens WHERE expires_at < now(); DELETE FROM users WHERE verified_at IS NULL AND invited_at IS NULL AND created_at < now() - interval '7 days'; DELETE FROM shares WHERE sent_at < now() - interval '1 year'; DELETE FROM logins WHERE at < now() - interval '6 months'; DELETE FROM admin_log WHERE at < now() - interval '1 year'");
