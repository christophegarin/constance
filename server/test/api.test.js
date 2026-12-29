/** Tests d'intégration. TEST_DATABASE_URL doit viser une base jetable : son schéma public est effacé. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createPool, migrate } from '../src/db.js';
import { buildApp } from '../src/app.js';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('Définissez TEST_DATABASE_URL (base jetable).');
if (!/test/.test(new URL(url).pathname)) throw new Error('Le nom de la base de test doit contenir « test ».');
const ORIGIN = 'https://constance.test', sent = [];
let app, pool, failMail = false;
const box = (kind) => async (...a) => { if (failMail) throw new Error('SMTP indisponible'); sent.push({ kind, a }); };
const mailer = { verify: box('verify'), exists: box('exists'), reset: box('reset'), share: box('share') };

before(async () => {
  pool = createPool(url); await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public'); await migrate(pool); await migrate(pool);
  app = await buildApp({ config: { publicUrl: ORIGIN, secureCookie: true, trustProxy: 'loopback', signupOpen: true, dailyShares: 2, operator: {} }, pool, mailer, logger: false });
});
after(async () => { await app.close(); await pool.end(); });

let ip = 1;
const call = async (method, path, body, s, headers = {}) => {
  // Une adresse par appel : la limitation de débit a son propre test.
  const r = await app.inject({ method, url: path, payload: body, headers: { origin: ORIGIN, 'x-forwarded-for': `10.0.${ip >> 8}.${ip++ & 255}`, ...(s ? { cookie: `session=${s}` } : {}), ...headers } });
  let json; try { json = r.json(); } catch { /* fichier */ }
  return { status: r.statusCode, json, raw: r };
};
const person = { name: 'Alice', sex: 'F', birthDate: '1985-04-02', heightCm: 168 }, PW = 'un mot de passe long';
const last = (kind) => sent.findLast((x) => x.kind === kind);
const tokenIn = (m) => m.a[1].split('=')[1];
async function account(email, extra = {}) {
  assert.equal((await call('POST', '/api/auth/signup', { email, password: PW, consent: true, ...person, ...extra })).status, 202);
  assert.equal((await call('POST', '/api/auth/verify', { token: tokenIn(last('verify')) })).status, 200);
  const r = await call('POST', '/api/auth/login', { email, password: PW, client: 'web' });
  assert.equal(r.status, 200); const s = r.raw.cookies[0]; assert.ok(s.httpOnly && s.secure && s.sameSite === 'Strict');
  const me = (await call('GET', '/api/me', undefined, s.value)).json; return { s: s.value, me, p: me.profiles[0].id };
}
const now = () => new Date().toISOString();
const bp = { kind: 'ta', readings: [[142, 90, 70], [138, 88, null], [137, 86, 73]] };
const today = new Date().toISOString().slice(0, 10), period = { from: '2020-01-01', to: '2099-01-01', tz: 'Europe/Paris' };

test('inscription : confirmation obligatoire, aucune fuite sur les comptes existants', async () => {
  const body = { email: 'Bob@Exemple.fr', password: PW, consent: true, ...person };
  assert.equal((await call('POST', '/api/auth/signup', body)).status, 202);
  assert.equal((await call('POST', '/api/auth/login', { email: 'bob@exemple.fr', password: PW, client: 'web' })).status, 403);
  const t = tokenIn(last('verify'));
  assert.equal((await call('POST', '/api/auth/verify', { token: t })).status, 200);
  assert.equal((await call('POST', '/api/auth/verify', { token: t })).status, 400);
  const again = await call('POST', '/api/auth/signup', { ...body, password: 'un autre mot de passe' });
  assert.equal(again.status, 202); assert.equal(sent.at(-1).kind, 'exists');
  assert.equal((await call('POST', '/api/auth/login', { email: 'bob@exemple.fr', password: 'un autre mot de passe', client: 'web' })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { email: 'bob@exemple.fr', password: PW, client: 'web' })).status, 200);
  assert.equal((await call('POST', '/api/auth/signup', { ...body, email: 'k@x.fr', birthDate: today })).status, 400);
  assert.equal((await call('POST', '/api/auth/signup', { ...body, email: 'k@x.fr', consent: false })).status, 400);
});
test('mesures : moyenne, pouls, validations', async () => {
  const { s, p } = await account('m@x.fr'), M = `/api/profiles/${p}/measurements`;
  const r = await call('POST', M, { ...bp, measuredAt: now() }, s);
  assert.equal(r.status, 201); assert.deepEqual(r.json.map((x) => [x.kind, x.value, x.value2]), [['ta', 139, 88], ['fc', 72, null]]);
  for (const b of [{ kind: 'ta', value: 120 }, { kind: 'ta', readings: [[80, 90, null], [120, 80, null], [120, 80, null]] }, { kind: 'poids', value: 5000 }, { kind: 'taille', value: 170 }, { kind: 'gly', value: 1 }, { kind: 'poids' }])
    assert.equal((await call('POST', M, { ...b, measuredAt: now() }, s)).status, 400, JSON.stringify(b));
  assert.equal((await call('POST', M, { kind: 'poids', value: 70, measuredAt: '2099-01-01T00:00:00Z' }, s)).status, 400);
  assert.equal((await call('PATCH', `/api/profiles/${p}`, { extraMetrics: ['gly'] }, s)).status, 200);
  assert.equal((await call('POST', M, { kind: 'gly', value: 1.05, measuredAt: now() }, s)).status, 201);
});
test('cloisonnement entre comptes', async () => {
  const a = await account('a@x.fr'), b = await account('b@x.fr');
  const m = (await call('POST', `/api/profiles/${a.p}/measurements`, { kind: 'poids', value: 60, measuredAt: now() }, a.s)).json[0];
  const base = `/api/profiles/${a.p}`, exp = { ...period, kinds: ['poids'] };
  for (const [method, path, body] of [['GET', `${base}/measurements`], ['POST', `${base}/measurements`, { kind: 'poids', value: 1, measuredAt: now() }], ['PATCH', base, { name: 'X' }], ['DELETE', base], ['DELETE', `/api/measurements/${m.id}`], ['POST', `${base}/export`, { ...exp, format: 'csv' }], ['POST', `${base}/share`, { ...exp, email: 'd@x.fr', message: '', copy: false }], ['PUT', `${base}/reminders/ta`, { enabled: true, schedule: { morning: '08:00', evening: '20:00' } }]]) {
    assert.equal((await call(method, path, body, b.s)).status, 404, `${method} ${path}`);
    assert.equal((await call(method, path, body)).status, 401, `${method} ${path} sans session`);
  }
  assert.equal((await call('GET', `${base}/measurements`, undefined, a.s)).json.length, 1);
});
test('enfants : ajout, taille, suppression', async () => {
  const { s, p } = await account('parent@x.fr'), y = new Date().getFullYear();
  assert.equal((await call('POST', '/api/profiles', { name: 'Majeur', sex: 'M', birthDate: `${y - 30}-01-01`, heightCm: 180, guardian: true }, s)).status, 400);
  const k = await call('POST', '/api/profiles', { name: 'Léo', sex: 'M', birthDate: `${y - 10}-01-01`, heightCm: 138, guardian: true }, s); assert.equal(k.status, 201);
  const M = `/api/profiles/${k.json.id}/measurements`, h = await call('POST', M, { kind: 'taille', value: 140.5, measuredAt: now() }, s);
  const height = async () => (await call('GET', '/api/me', undefined, s)).json.profiles[1].heightCm;
  assert.equal(await height(), 140.5); await call('DELETE', `/api/measurements/${h.json[0].id}`, undefined, s); assert.equal(await height(), 138);
  assert.equal((await call('DELETE', `/api/profiles/${p}`, undefined, s)).status, 400);
  assert.equal((await call('DELETE', `/api/profiles/${k.json.id}`, undefined, s)).status, 200);
  const teen = await account('ado@x.fr', { birthDate: `${y - 16}-01-01` });
  assert.equal((await call('POST', '/api/profiles', { name: 'Z', sex: 'M', birthDate: `${y - 5}-01-01`, heightCm: 100, guardian: true }, teen.s)).status, 403);
});
test('envoi au médecin : seules les constantes choisies partent, en pièce jointe', async () => {
  const { s, p } = await account('part@x.fr', { name: '=Alice; "test"' }), M = `/api/profiles/${p}/measurements`;
  await call('POST', M, { ...bp, measuredAt: now() }, s); await call('POST', M, { kind: 'poids', value: 71.5, measuredAt: now() }, s);
  const body = { ...period, kinds: ['ta'], email: 'Dr@Exemple.fr', message: 'Bonjour docteur', copy: true };
  assert.equal((await call('POST', `/api/profiles/${p}/share`, body, s)).status, 200);
  const m = last('share').a[0]; assert.equal(m.to, 'dr@exemple.fr'); assert.equal(m.replyTo, 'part@x.fr'); assert.equal(m.cc, 'part@x.fr'); assert.equal(m.pdf.subarray(0, 5).toString(), '%PDF-');
  const log = (await call('GET', '/api/shares', undefined, s)).json; assert.deepEqual(log[0].kinds, ['ta']);
  failMail = true; assert.equal((await call('POST', `/api/profiles/${p}/share`, body, s)).status, 502); failMail = false;
  assert.equal((await call('POST', `/api/profiles/${p}/share`, body, s)).status, 200);
  assert.equal((await call('POST', `/api/profiles/${p}/share`, body, s)).status, 429);
  const csv = (await call('POST', `/api/profiles/${p}/export`, { ...period, kinds: ['ta'], format: 'csv' }, s)).raw.body;
  assert.match(csv, /"'=Alice; ""test"""/); assert.match(csv, /139;88;mmHg/); assert.doesNotMatch(csv, /Poids|71,5/);
  assert.equal((await call('POST', `/api/profiles/${p}/export`, { ...period, kinds: ['spo2'], format: 'pdf' }, s)).status, 400);
});
test('sécurité : origine, mot de passe, app Android, suppression', async () => {
  const { s, p } = await account('sec@x.fr');
  assert.equal((await call('PATCH', `/api/profiles/${p}`, { name: 'X' }, s, { origin: 'https://pirate.test' })).status, 403);
  const other = (await call('POST', '/api/auth/login', { email: 'sec@x.fr', password: PW, client: 'app' }, undefined, { origin: 'https://localhost' })).json.token;
  const viaApp = () => call('GET', '/api/me', undefined, undefined, { origin: 'https://localhost', authorization: `Bearer ${other}` });
  assert.equal((await viaApp()).status, 200);
  assert.equal((await call('POST', '/api/me/password', { current: 'faux', password: 'nouveau mot de passe' }, s)).status, 400);
  assert.equal((await call('POST', '/api/me/password', { current: PW, password: 'nouveau mot de passe' }, s)).status, 200);
  assert.equal((await viaApp()).status, 401); assert.equal((await call('GET', '/api/me', undefined, s)).status, 200);
  assert.equal((await call('POST', '/api/auth/forgot', { email: 'inconnu@x.fr' })).status, 202);
  await call('POST', '/api/auth/forgot', { email: 'sec@x.fr' }); await new Promise((r) => setTimeout(r, 200));
  assert.equal((await call('POST', '/api/auth/reset', { token: tokenIn(last('reset')), password: PW })).status, 200);
  assert.equal((await call('GET', '/api/me', undefined, s)).status, 401);
  const s2 = (await call('POST', '/api/auth/login', { email: 'sec@x.fr', password: PW, client: 'web' })).raw.cookies[0].value;
  assert.equal((await call('GET', '/api/me/export', undefined, s2)).json.email, 'sec@x.fr');
  assert.equal((await call('POST', '/api/me/delete', { password: PW }, s2)).status, 200);
  assert.equal((await pool.query('SELECT 1 FROM profiles WHERE id = $1', [p])).rowCount, 0);
});
test('limitation des tentatives de connexion', async () => {
  const hit = () => app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'z@x.fr', password: 'x', client: 'web' }, headers: { 'x-forwarded-for': '9.9.9.9' } });
  const codes = []; for (let i = 0; i < 11; i++) codes.push((await hit()).statusCode);
  assert.equal(codes[9], 401); assert.equal(codes[10], 429);
});
