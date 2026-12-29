import { loadConfig } from './config.js';
import { createPool, migrate } from './db.js';
import { createMailer } from './mail.js';
import { buildApp, cleanup } from './app.js';

const config = loadConfig(), pool = createPool(config.databaseUrl);
await migrate(pool);
const app = await buildApp({ config, pool, mailer: createMailer(config.mail) });
await app.listen({ host: config.host, port: config.port });
const sweep = () => cleanup(pool).catch((e) => app.log.error(e));
sweep(); const timer = setInterval(sweep, 6 * 3600e3);
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, async () => { clearInterval(timer); await app.close(); await pool.end(); process.exit(0); });
