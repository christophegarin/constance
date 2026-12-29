import pg from 'pg';
import { readdir, readFile } from 'node:fs/promises';

pg.types.setTypeParser(1700, Number); // numeric
pg.types.setTypeParser(1082, (v) => v); // date : garder 'AAAA-MM-JJ', sans fuseau

export function createPool(url) {
  const pool = new pg.Pool(url ? { connectionString: url } : {});
  pool.on('error', (e) => console.error('Connexion PostgreSQL perdue :', e.message));
  return pool;
}

export async function tx(pool, fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { c.release(); }
}

export async function migrate(pool) {
  const dir = new URL('../migrations/', import.meta.url);
  await tx(pool, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(727201)');
    await c.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await c.query('SELECT name FROM migrations')).rows.map((r) => r.name));
    for (const f of (await readdir(dir)).filter((x) => x.endsWith('.sql')).sort()) {
      if (done.has(f)) continue;
      await c.query(await readFile(new URL(f, dir), 'utf8'));
      await c.query('INSERT INTO migrations (name) VALUES ($1)', [f]);
    }
  });
}
