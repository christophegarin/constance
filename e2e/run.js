/** Parcours complet dans un vrai navigateur, avec un faux serveur SMTP.
 *  TEST_DATABASE_URL=postgres://…/constance_test_e2e node e2e/run.js [dossier de captures]
 *  Le schéma public de cette base est effacé. */
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createPool } from '../server/src/db.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const db = process.env.TEST_DATABASE_URL, shots = process.argv[2];
if (!/test/.test(new URL(db).pathname)) throw new Error('Le nom de la base doit contenir « test ».');
const mails = [];
const smtp = net.createServer((s) => {
  let data = null, to = [], buf = ''; s.write('220 test\r\n'); s.on('error', () => {});
  s.on('data', (d) => {
    buf += d;
    for (let i; (i = buf.indexOf('\r\n')) >= 0;) {
      const l = buf.slice(0, i); buf = buf.slice(i + 2);
      if (data !== null) { if (l === '.') { mails.push({ to, raw: data }); data = null; to = []; s.write('250 ok\r\n'); } else data += `${l}\r\n`; } else if (/^DATA/i.test(l)) { data = ''; s.write('354 go\r\n'); } else if (/^QUIT/i.test(l)) s.end('221 bye\r\n'); else { if (/^RCPT/i.test(l)) to.push(l.match(/<(.*)>/)[1]); s.write('250 ok\r\n'); }
    }
  });
}).listen(2526);
const until = async (f, what) => { for (let i = 0; i < 100; i++) { const r = await f(); if (r) return r; await new Promise((ok) => setTimeout(ok, 100)); } throw new Error(`Délai dépassé : ${what}`); };
const pool = createPool(db); await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
const URL0 = 'http://localhost:3100';
const srv = spawn('node', ['server/src/index.js'], { stdio: ['ignore', process.env.LOGS ? 'inherit' : 'ignore', 'inherit'], env: { ...process.env, DATABASE_URL: db, PORT: '3100', PUBLIC_URL: URL0, MAIL_FROM: 'Constance <constance@exemple.fr>', SMTP_HOST: 'localhost', SMTP_PORT: '2526', SMTP_ALLOW_PLAINTEXT: 'true' } });
let browser, code = 0; const errs = [];
try {
  await until(() => fetch(`${URL0}/api/health`).then((r) => r.ok, () => false), 'démarrage du serveur');
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 850 }, acceptDownloads: true, locale: 'fr-FR', timezoneId: 'Europe/Paris' }), errors = errs; page.setDefaultTimeout(3000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/401|403|400/.test(m.text())) errors.push(m.text()); });
  const shot = async (n) => { if (!shots) return; await page.waitForTimeout(150); await page.screenshot({ path: `${shots}/${n}.png`, fullPage: true }); };
  const nav = (n) => page.evaluate((h) => { location.hash = h; }, n), text = (s) => page.locator(s).first().innerText();
  const PW = 'cheval correct pile agrafe', y = new Date().getFullYear();

  await page.goto(URL0); await shot('connexion');
  await page.click('text=Créer un compte'); await page.fill('#nmail', 'Camille@exemple.fr'); await page.click('.go');
  await page.fill('#nn', 'Camille <b>Moreau</b>'); await page.fill('#ncm', '168'); await page.fill('#nb', '1983-01-14'); await page.click('.go');
  await page.fill('#npw', PW); await page.check('#c1'); await page.check('#c2'); await page.click('.go'); await page.waitForSelector('text=Consultez vos e-mails');
  const m = await until(() => mails.find((x) => /Confirmer/.test(x.raw)), 'e-mail de confirmation');
  const link = m.raw.replace(/=\r\n/g, '').replace(/=3D/g, '=').match(/http:\/\/localhost:3100\/#confirmer=[\w-]{43}/)[0];
  await page.goto(link); await page.reload().catch(() => {}); await page.goto('about:blank'); await page.goto(link);
  await page.click('form .go'); await page.waitForSelector('text=Adresse confirmée');
  await page.fill('#mail', 'camille@exemple.fr'); await page.fill('#pw', 'mauvais'); await page.click('form .go'); await page.waitForSelector('text=incorrect');
  await page.fill('#pw', PW); await page.click('form .go'); await page.waitForSelector('text=Bonjour Camille');

  // Série de tension, puis trois prises
  await page.click('text=Lancer une série'); await page.fill('#sd', await page.getAttribute('#sd', 'min')); await page.click('form .go'); await page.waitForSelector('.ser'); await shot('serie');
  await page.click('text=Prendre ma tension');
  for (const [a, b, c] of [[142, 90, '70'], [138, 88, ''], [137, 86, '73']]) {
    if (await page.locator('[data-a=skip]').count()) await page.click('[data-a=skip]');
    await page.fill('#sys', String(a)); await page.fill('#dia', String(b)); await page.fill('#pul', c); await page.click('form .go');
    if (a === 142) { await page.waitForSelector('#tm'); await shot('attente'); }
  }
  await page.waitForSelector('text=Au-dessus du repère de 135/85'); assert.deepEqual(await page.locator('.lcd svg').evaluateAll((x) => x.map((e) => e.getAttribute('aria-label'))), ['139', '88']); await shot('resultat');

  // Historique, directement en base, pour les graphiques et le PDF
  await pool.query("INSERT INTO measurements (profile_id, kind, value, value2, readings, measured_at) SELECT p.id, 'ta', 130 + i / 3 + (i * 7 % 5), 80 + i / 5 + (i * 3 % 4), NULL, now() - i * interval '3 days' FROM profiles p, generate_series(1, 28) i");
  await pool.query("INSERT INTO measurements (profile_id, kind, value, measured_at) SELECT p.id, 'poids', 72 + i * 0.3, now() - i * interval '9 days' FROM profiles p, generate_series(1, 9) i");
  await page.reload(); await page.waitForSelector('text=Bonjour Camille').catch(() => {}); await nav('mesurer'); await page.click('text=Poids'); await page.fill('#one', '71,8'); await page.click('form .go'); await page.waitForSelector('text=IMC 25,4');
  await nav('accueil'); await page.waitForSelector('.ch circle'); await shot('accueil'); assert.ok(await page.locator('.ser i.on').count() === 3);
  await nav('suivi'); await page.waitForSelector('text=Voir les mesures'); await shot('suivi');

  // Suivi → partager : seule la constante affichée est cochée
  await page.click('text=Partager avec mon médecin'); await page.waitForSelector('#doc'); assert.ok(await page.isChecked('#h-ta')); assert.ok(!(await page.isChecked('#h-poids')));
  await page.check('#h-poids'); await page.fill('#doc', 'dr.martin@exemple.fr'); await page.fill('#msg', 'Bonjour docteur'); await shot('partager');
  await page.click('form .go'); await page.waitForSelector('dialog[open]'); await shot('confirmation'); await page.click('dialog .go'); await page.waitForSelector('text=Relevé envoyé');
  const share = await until(() => mails.find((x) => x.to.includes('dr.martin@exemple.fr')), 'e-mail au médecin');
  assert.match(share.raw, /Content-Type: application\/pdf/); assert.match(share.raw, /Reply-To: camille@exemple.fr/i); assert.deepEqual(share.to, ['dr.martin@exemple.fr']);
  for (const f of ['PDF', 'CSV']) { const [d] = await Promise.all([page.waitForEvent('download'), page.click(`text=Télécharger le ${f}`)]); const b = readFileSync(await d.path()); assert.ok(f === 'PDF' ? b.subarray(0, 4).toString() === '%PDF' : b.toString().includes('139;88;mmHg')); }

  // Rappels, constantes en plus, enfant
  await nav('rappels'); await page.check('#on-poids'); await page.selectOption('#f-poids', 'weekly'); await page.click('form[data-k=poids] button'); await page.waitForSelector('text=Rappel enregistré'); await page.reload(); await page.waitForSelector('#on-poids'); assert.ok(await page.isChecked('#on-poids')); assert.equal(await page.inputValue('#f-poids'), 'weekly'); await shot('rappels');
  await nav('constantes'); await page.click('[data-a="ext:tt"]'); await page.waitForSelector('text=Tour de taille ajouté'); await shot('constantes');
  await nav('famille'); await page.fill('#kn', 'Léo'); await page.selectOption('#ksx', 'M'); await page.fill('#kcm', '140'); await page.fill('#kb', `${y - 10}-01-20`); await page.check('#kc'); await page.click('form .go'); await page.waitForSelector('text=Profil enfant ajouté'); await shot('famille');
  await pool.query("INSERT INTO measurements (profile_id, kind, value, measured_at) SELECT p.id, 'taille', 140 - i * 1.8, now() - i * interval '120 days' FROM profiles p, generate_series(1, 4) i WHERE NOT is_self");
  await pool.query("INSERT INTO measurements (profile_id, kind, value, measured_at) SELECT p.id, 'poids', 36 - i * 1.4, now() - i * interval '120 days' FROM profiles p, generate_series(0, 4) i WHERE NOT is_self");
  await page.selectOption('#who', { index: 1 }); await page.waitForSelector('text=Carnet de Léo'); await page.waitForSelector('.ch circle'); await shot('enfant');
  await nav('suivi'); await page.click('text=IMC'); await page.click('text=Tout'); await shot('imc-enfant'); assert.equal(await page.locator('text=/135\\/85/').count(), 0);
  await nav('compte'); await shot('compte'); await nav('sources'); await nav('confidentialite'); await shot('confidentialite');

  // Téléphone : aucun débordement horizontal
  await page.setViewportSize({ width: 360, height: 740 });
  for (const v of ['accueil', 'mesurer', 'suivi', 'rappels', 'partager', 'famille', 'constantes', 'sources', 'compte']) { await nav(v); await page.waitForTimeout(120); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 360, `débordement : ${v}`); await shot(`m-${v}`); }
  await nav('compte'); await page.click('text=Supprimer mon compte'); await page.fill('#dpw', PW); await page.click('dialog .danger'); await page.waitForSelector('text=Compte supprimé');
  assert.equal((await pool.query('SELECT count(*)::int n FROM measurements')).rows[0].n, 0);
  assert.equal(await page.locator('b >> text=Moreau').count(), 0); assert.deepEqual(errors, []);
  console.log('Parcours complet réussi');
} catch (e) { code = 1; console.error(e); if (browser && shots) for (const p of browser.contexts().flatMap((c) => c.pages())) await p.screenshot({ path: `${shots}/echec.png` }); } finally { if (code) console.error("Erreurs de page :", errs); await browser?.close(); srv.kill(); smtp.close(); await pool.end(); process.exit(code); }
