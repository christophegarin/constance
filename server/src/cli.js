/** Dépannage depuis le serveur : premier compte admin, ou admin qui a perdu son accès. */
import { loadConfig } from './config.js';
import { createPool, migrate, tx } from './db.js';
import { clearMfa } from './admin.js';
import { issueToken } from './tokens.js';

const [cmd, raw] = process.argv.slice(2), mail = raw?.trim().toLowerCase();
if (!['create-admin', 'reset-mfa'].includes(cmd) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail ?? '')) {
  console.error('Usage : node server/src/cli.js create-admin adresse@exemple.fr\n        node server/src/cli.js reset-mfa adresse@exemple.fr'); process.exit(2);
}
const config = loadConfig(), pool = createPool(config.databaseUrl); await migrate(pool);
try {
  await tx(pool, async (c) => {
    if (cmd === 'create-admin') {
      const { rows: [old] } = await c.query('SELECT id, role FROM users WHERE email = $1', [mail]);
      if (old && old.role !== 'admin') throw new Error('Cette adresse est déjà celle d’un compte utilisateur. Un compte admin ne contient aucune donnée de santé : choisissez une autre adresse.');
      const id = old?.id ?? (await c.query("INSERT INTO users (email, role, invited_at) VALUES ($1, 'admin', now()) RETURNING id", [mail])).rows[0].id;
      const url = await issueToken(c, config.publicUrl, id, 'invite', 24);
      console.log(`Ouvrez ce lien pour choisir le mot de passe de ${mail}. Il est valable 24 heures et ne sert qu’une fois :\n\n${url}\n`);
    } else {
      const { rows: [u] } = await c.query('SELECT id FROM users WHERE email = $1', [mail]); if (!u) throw new Error('Compte introuvable.');
      await clearMfa(c, u.id); await c.query('DELETE FROM sessions WHERE user_id = $1', [u.id]); console.log(`Double authentification réinitialisée pour ${mail}.`);
    }
    await c.query('INSERT INTO admin_log (admin_email, action, target) VALUES ($1, $2, $3)', ['ligne de commande', cmd === 'create-admin' ? 'Création d’un compte admin' : 'Réinitialisation de la double authentification', mail]);
  });
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { await pool.end(); }
