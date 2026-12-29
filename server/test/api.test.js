/** Tests d'intégration. TEST_DATABASE_URL doit viser une base jetable : son schéma public est effacé. */
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createPool, migrate } from '../src/db.js';
import { buildApp } from '../src/app.js';
import { stepAt, totp } from '../src/totp.js';

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('Définissez TEST_DATABASE_URL (base jetable).');
if (!/test/.test(new URL(url).pathname)) throw new Error('Le nom de la base de test doit contenir « test ».');
const ORIGIN = 'https://constance.test', sent = [];
let app, pool, failMail = false;
const box = (kind) => async (...a) => { if (failMail) throw new Error('SMTP indisponible'); sent.push({ kind, a }); };
const mailer = { verify: box('verify'), exists: box('exists'), reset: box('reset'), share: box('share'), invite: box('invite'), mfaReset: box('mfaReset') };

before(async () => {
  pool = createPool(url); await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public'); await migrate(pool); await migrate(pool);
  app = await buildApp({ config: { publicUrl: ORIGIN, secureCookie: true, trustProxy: 'loopback', signupOpen: true, appSecret: 'x'.repeat(40), dailyShares: 2, operator: {} }, pool, mailer, logger: false });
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
const contact = { role: 'medecin', name: 'Dr Martin', phone: '01 02 03 04 05', email: '', address: '' };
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
  for (const b of [{ kind: 'ta', value: 120 }, { kind: 'ta', readings: [[80, 90, null], [120, 80, null], [120, 80, null]] }, { kind: 'poids', value: 5000 }, { kind: 'taille', value: 170 }, { kind: 'gly', value: 100 }, { kind: 'poids' }])
    assert.equal((await call('POST', M, { ...b, measuredAt: now() }, s)).status, 400, JSON.stringify(b));
  assert.equal((await call('POST', M, { kind: 'poids', value: 70, measuredAt: '2099-01-01T00:00:00Z' }, s)).status, 400);
  assert.equal((await call('POST', M, { kind: 'gly', value: 1.05, measuredAt: now() }, s)).status, 201);
});
test('rappels par défaut, et choix conservés', async () => {
  const { s, p } = await account('rappel@x.fr'), get = async () => Object.fromEntries((await call('GET', '/api/reminders', undefined, s)).json.map((r) => [r.kind, r]));
  let r = await get();
  assert.deepEqual(['ta', 'poids', 'tt'].map((k) => [r[k].enabled, r[k].schedule.freq]), [[true, 'every3months'], [true, 'monthly'], [true, 'yearly']]);
  const put = (k, enabled, schedule) => call('PUT', `/api/profiles/${p}/reminders/${k}`, { enabled, schedule }, s);
  assert.equal((await put('poids', false, r.poids.schedule)).status, 200);
  assert.equal((await put('ta', true, { ...r.ta.schedule, freq: 'every6months' })).status, 200);
  assert.equal((await put('ta', true, { ...r.ta.schedule, freq: 'daily' })).status, 400);
  r = await get(); assert.equal(r.poids.enabled, false); assert.equal(r.ta.schedule.freq, 'every6months');
});
test('cloisonnement entre comptes', async () => {
  const a = await account('a@x.fr'), b = await account('b@x.fr');
  const m = (await call('POST', `/api/profiles/${a.p}/measurements`, { kind: 'poids', value: 60, measuredAt: now() }, a.s)).json[0];
  const base = `/api/profiles/${a.p}`, exp = { ...period, kinds: ['poids'] };
  for (const [method, path, body] of [['GET', `${base}/measurements`], ['POST', `${base}/measurements`, { kind: 'poids', value: 1, measuredAt: now() }], ['PATCH', base, { name: 'X' }], ['DELETE', base], ['DELETE', `/api/measurements/${m.id}`], ['POST', `${base}/export`, { ...exp, format: 'csv' }], ['POST', `${base}/share`, { ...exp, email: 'd@x.fr', message: '', copy: false }], ['GET', `${base}/care`], ['POST', `${base}/contacts`, contact], ['PUT', `${base}/reminders/ta`, { enabled: true, schedule: { morning: '08:00', evening: '20:00' } }]]) {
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
test('espace utilisateur : ses connexions seulement, autres appareils déconnectés', async () => {
  const { s } = await account('log@x.fr'), b = await account('log2@x.fr'), body = { email: 'log@x.fr', password: PW };
  await call('POST', '/api/auth/login', { ...body, password: 'faux', client: 'web' });
  const t = (await call('POST', '/api/auth/login', { ...body, client: 'app' })).json.token; await new Promise((r) => setTimeout(r, 100));
  const L = (await call('GET', '/api/me/logins', undefined, s)).json; assert.deepEqual(L.map((x) => [x.client, x.ok]), [['app', true], ['web', false], ['web', true]]); assert.deepEqual(Object.keys(L[0]).sort(), ['at', 'client', 'ip', 'ok']);
  assert.equal((await call('GET', '/api/me/logins', undefined, b.s)).json.length, 1); assert.equal((await call('GET', '/api/me/logins')).status, 401);
  assert.equal((await call('POST', '/api/me/logout-others', undefined, s)).json.closed, 1);
  assert.equal((await call('GET', '/api/me', undefined, undefined, { authorization: `Bearer ${t}` })).status, 401); assert.equal((await call('GET', '/api/me', undefined, s)).status, 200); assert.equal((await call('GET', '/api/me', undefined, b.s)).status, 200);
});
test('limitation des tentatives de connexion', async () => {
  const hit = () => app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'z@x.fr', password: 'x', client: 'web' }, headers: { 'x-forwarded-for': '9.9.9.9' } });
  const codes = []; for (let i = 0; i < 11; i++) codes.push((await hit()).statusCode);
  assert.equal(codes[9], 401); assert.equal(codes[10], 429);
});

const unb32 = (k) => { let b = ''; for (const c of k) b += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'); return Buffer.from(b.match(/.{8}/g).map((x) => parseInt(x, 2))); };
/** Active la double authentification ; renvoie de quoi produire des codes jamais utilisés. */
async function enableMfa(s, email) {
  const { json: { key, uri } } = await call('POST', '/api/me/mfa/setup', { password: PW }, s); assert.match(uri, /^otpauth:\/\/totp\/Constance/);
  const secret = unb32(key), code = totp(secret, stepAt() - 1), r = await call('POST', '/api/me/mfa/enable', { code }, s); assert.equal(r.status, 200); assert.equal(r.json.codes.length, 10);
  const forget = () => pool.query('UPDATE users SET totp_last_step = 0 WHERE email = $1', [email]);
  return { secret, code, codes: r.json.codes, forget };
}
async function adminAccount(email) {
  await pool.query("INSERT INTO users (email, role, invited_at) VALUES ($1, 'admin', now())", [email]);
  await call('POST', '/api/auth/forgot', { email }); await new Promise((r) => setTimeout(r, 150));
  assert.equal((await call('POST', '/api/auth/reset', { token: tokenIn(last('reset')), password: PW })).status, 200);
  return (await call('POST', '/api/auth/login', { email, password: PW, client: 'web' })).raw.cookies[0].value;
}

test('TOTP : vecteurs de la RFC 6238', () => {
  const k = Buffer.from('12345678901234567890');
  assert.deepEqual([59, 1111111109, 1234567890, 20000000000].map((t) => totp(k, Math.floor(t / 30))), ['287082', '081804', '005924', '353130']);
});
test('double authentification : code, rejeu, secours, blocage', async () => {
  const email = 'mfa@x.fr', { s } = await account(email), m = await enableMfa(s, email);
  const login = async () => { const r = await call('POST', '/api/auth/login', { email, password: PW, client: 'web' }); assert.equal(r.raw.cookies.length, 0); return r.json.mfa; };
  const step2 = async (code, t) => call('POST', '/api/auth/mfa', { ticket: t ?? await login(), code, client: 'web' });
  assert.equal((await step2(m.code)).status, 400, 'un code ne sert qu’une fois');
  const t = await login(), ok = await step2(totp(m.secret, stepAt() + 1), t); assert.equal(ok.status, 200); assert.equal(ok.raw.cookies.length, 1);
  assert.equal((await step2(m.codes[0], t)).status, 401, 'le ticket ne sert qu’une fois');
  assert.equal((await step2(m.codes[0].toUpperCase())).status, 200); assert.equal((await step2(m.codes[0])).status, 400);
  const raw = (await pool.query('SELECT totp_secret FROM users WHERE email = $1', [email])).rows[0].totp_secret; assert.ok(!raw.includes(m.secret), 'secret chiffré');
  for (let i = 0; i < 10; i++) await step2('000000');
  assert.equal((await step2(m.codes[1])).status, 429);
  await pool.query("UPDATE users SET mfa_fail_at = now() - interval '16 minutes' WHERE email = $1", [email]);
  assert.equal((await call('POST', '/api/me/mfa/disable', { password: 'faux', code: m.codes[2] }, s)).status, 400);
  assert.equal((await call('POST', '/api/me/mfa/disable', { password: PW, code: m.codes[2] }, s)).status, 200);
  assert.equal((await call('POST', '/api/auth/login', { email, password: PW, client: 'web' })).raw.cookies.length, 1);
});
test('objectif de tension : accord explicite, adultes seulement', async () => {
  const { s, p, me } = await account('cible@x.fr'), P = `/api/profiles/${p}`; assert.equal(me.profiles[0].bpTarget, null);
  assert.equal((await call('PATCH', P, { bpTarget: { sys: 140, dia: 85 } }, s)).status, 400);
  assert.equal((await call('PATCH', P, { bpTarget: { sys: 100, dia: 95, fixedByDoctor: true } }, s)).status, 400);
  assert.deepEqual((await call('PATCH', P, { bpTarget: { sys: 140, dia: 85, fixedByDoctor: true } }, s)).json.bpTarget, { sys: 140, dia: 85 });
  assert.deepEqual((await call('PATCH', P, { name: 'Autre' }, s)).json.bpTarget, { sys: 140, dia: 85 });
  assert.equal((await call('PATCH', P, { bpTarget: null }, s)).json.bpTarget, null);
});
test('praticiens, prévention, vaccins', async () => {
  const { s, p } = await account('soin@x.fr'), other = await account('soin2@x.fr'), P = `/api/profiles/${p}`;
  const c = await call('POST', `${P}/contacts`, contact, s); assert.equal(c.status, 201);
  assert.equal((await call('POST', `${P}/contacts`, { ...contact, phone: 'javascript:x' }, s)).status, 400);
  assert.equal((await call('PUT', `/api/profiles/${other.p}/contacts/${c.json.id}`, contact, other.s)).status, 404);
  assert.equal((await call('DELETE', `/api/profiles/${other.p}/contacts/${c.json.id}`, undefined, other.s)).status, 404);
  const d = { kind: 'dents', title: 'Dentiste', lastOn: '2026-01-10', everyMonths: 6, appointmentOn: null, remind: true };
  assert.equal((await call('POST', `${P}/prevention`, d, s)).status, 201); assert.equal((await call('POST', `${P}/prevention`, d, s)).status, 409);
  assert.equal((await call('POST', `${P}/prevention`, { ...d, kind: 'sein', lastOn: '2099-01-01' }, s)).status, 400);
  const v = { vaccine: 'dtcap', givenOn: '2025-05-05', product: 'Produit', lot: 'A1', practitioner: '' };
  assert.equal((await call('POST', `${P}/vaccinations`, v, s)).status, 201); assert.equal((await call('POST', `${P}/vaccinations`, { ...v, givenOn: '1980-01-01' }, s)).status, 400);
  const all = (await call('GET', `${P}/care`, undefined, s)).json;
  assert.deepEqual([all.contacts[0].name, all.prevention[0].everyMonths, all.prevention[0].lastOn, all.vaccinations[0].givenOn], ['Dr Martin', 6, '2026-01-10', '2025-05-05']);
  assert.equal((await call('GET', '/api/me/export', undefined, s)).json.profiles[0].vaccinations.length, 1);
});
test('admin : aucun accès aux données de santé, double authentification obligatoire', async () => {
  const u = await account('patient@x.fr', { name: 'Zébulon' });
  await call('POST', `/api/profiles/${u.p}/measurements`, { ...bp, measuredAt: now() }, u.s); await call('POST', `/api/profiles/${u.p}/contacts`, contact, u.s);
  const a = await adminAccount('admin@x.fr'), ADMIN = ['stats', 'users', 'log'];
  for (const x of ADMIN) { assert.equal((await call('GET', `/api/admin/${x}`, undefined, a)).status, 403, 'sans double authentification'); assert.equal((await call('GET', `/api/admin/${x}`, undefined, u.s)).status, 404); assert.equal((await call('GET', `/api/admin/${x}`)).status, 401); }
  const m = await enableMfa(a, 'admin@x.fr');
  assert.equal((await call('POST', '/api/me/mfa/disable', { password: PW, code: m.codes[0] }, a)).status, 403);
  const P = `/api/profiles/${u.p}`, exp = { ...period, kinds: ['ta'] };
  for (const [method, path, body] of [['GET', `${P}/measurements`], ['GET', `${P}/care`], ['POST', `${P}/export`, { ...exp, format: 'csv' }], ['POST', `${P}/share`, { ...exp, email: 'd@x.fr', message: '', copy: false }], ['GET', '/api/reminders'], ['GET', '/api/shares'], ['POST', '/api/profiles', { ...person, guardian: true }], ['POST', '/api/me/profile', { ...person, consent: true }]])
    assert.equal((await call(method, path, body, a)).status, 403, `${method} ${path}`);
  const list = await call('GET', '/api/admin/users?q=patient', undefined, a), row = list.json.users[0];
  assert.deepEqual(Object.keys(row).sort(), ['createdAt', 'email', 'id', 'lastLogin', 'mfa', 'role', 'self', 'sessions', 'status']); assert.match(row.lastLogin.ip, /^10\.0\./);
  const stats = await call('GET', '/api/admin/stats', undefined, a), logins = await call('GET', `/api/admin/users/${row.id}/logins`, undefined, a);
  assert.ok(stats.json.measurements.total >= 2); assert.equal(stats.json.signups.length, 26); assert.equal(stats.json.signups.reduce((n, x) => n + x.n, 0), stats.json.accounts.users);
  for (const r of [list, stats, logins, await call('GET', '/api/admin/log', undefined, a)]) assert.doesNotMatch(r.raw.body, new RegExp(`Zébulon|Martin|139|${u.p}|password|totp`));
});
test('admin : création, invitation, réinitialisations, suspension, suppression', async () => {
  const a = await adminAccount('chef@x.fr'); await enableMfa(a, 'chef@x.fr'); const A = '/api/admin/users', find = async (e) => (await call('GET', `${A}?q=${e}`, undefined, a)).json.users[0];
  assert.equal((await call('POST', A, { email: 'Neuf@x.fr', role: 'user' }, a)).status, 201); assert.equal((await call('POST', A, { email: 'neuf@x.fr', role: 'user' }, a)).status, 409);
  assert.equal((await call('POST', '/api/auth/login', { email: 'neuf@x.fr', password: PW, client: 'web' })).status, 401);
  assert.equal((await find('neuf')).status, 'pending');
  assert.equal((await call('POST', '/api/auth/reset', { token: tokenIn(last('invite')), password: PW })).status, 200);
  const s = (await call('POST', '/api/auth/login', { email: 'neuf@x.fr', password: PW, client: 'web' })).raw.cookies[0].value;
  assert.equal((await call('GET', '/api/me', undefined, s)).json.profiles.length, 0);
  assert.equal((await call('POST', '/api/me/profile', { ...person, consent: false }, s)).status, 400); assert.equal((await call('POST', '/api/me/profile', { ...person, consent: true }, s)).status, 201); assert.equal((await call('POST', '/api/me/profile', { ...person, consent: true }, s)).status, 409);
  const u = await find('neuf'); await enableMfa(s, 'neuf@x.fr');
  assert.equal((await call('POST', `${A}/${u.id}/password`, undefined, a)).status, 200); assert.equal(last('reset').a[0], 'neuf@x.fr');
  assert.equal((await call('POST', `${A}/${u.id}/mfa-reset`, undefined, a)).status, 200); assert.equal((await call('GET', '/api/me', undefined, s)).status, 401); assert.equal(last('mfaReset').a[0], 'neuf@x.fr');
  const s2 = (await call('POST', '/api/auth/login', { email: 'neuf@x.fr', password: PW, client: 'web' })).raw.cookies[0].value;
  assert.equal((await call('POST', `${A}/${u.id}/suspend`, { on: true }, a)).status, 200); assert.equal((await call('GET', '/api/me', undefined, s2)).status, 401); assert.equal((await call('POST', '/api/auth/login', { email: 'neuf@x.fr', password: PW, client: 'web' })).status, 403);
  assert.equal((await call('POST', `${A}/${u.id}/suspend`, { on: false }, a)).status, 200); assert.equal((await find('neuf')).status, 'active');
  const self = await find('chef'); for (const x of ['mfa-reset', 'logout']) assert.equal((await call('POST', `${A}/${self.id}/${x}`, undefined, a)).status, 400); assert.equal((await call('DELETE', `${A}/${self.id}`, undefined, a)).status, 400);
  assert.equal((await call('DELETE', `${A}/${u.id}`, undefined, a)).status, 200); assert.equal(await find('neuf'), undefined);
  assert.ok((await call('GET', '/api/admin/log', undefined, a)).json.length >= 6);
});
test('inscriptions fermées', async () => {
  const closed = await buildApp({ config: { publicUrl: ORIGIN, secureCookie: true, trustProxy: 'loopback', signupOpen: false, appSecret: 'x'.repeat(40), dailyShares: 2, operator: {} }, pool, mailer, logger: false });
  assert.equal((await closed.inject({ method: 'POST', url: '/api/auth/signup', headers: { origin: ORIGIN }, payload: { email: 'q@x.fr', password: PW, consent: true, ...person } })).statusCode, 403); await closed.close();
});
