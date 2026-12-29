/** Praticiens, rendez-vous de prévention et carnet de vaccination : un même modèle, une liste par profil. */
import { PREVENTION, VACCINES } from '@constance/shared';

export const ROLES = ['medecin', 'dentiste', 'pediatre', 'gynecologue', 'sagefemme', 'cardiologue', 'ophtalmologue', 'infirmier', 'pharmacie', 'autre'];
const MAX = 300, iso = () => new Date(Date.now() + 864e5).toISOString().slice(0, 10);

export function careRoutes(r, { q, own, fail, obj, str, date, uuid }) {
  const text = (max) => ({ type: 'string', maxLength: max }), orNull = (s) => ({ anyOf: [s, { type: 'null' }] });
  const TABLES = {
    contacts: {
      cols: { role: 'role', name: 'name', phone: 'phone', email: 'email', address: 'address' }, order: 'created_at',
      schema: { role: { enum: ROLES }, name: str(1, 100), phone: { type: 'string', maxLength: 30, pattern: '^[0-9+(). /-]*$' }, email: { anyOf: [{ type: 'string', format: 'email', maxLength: 254 }, { const: '' }] }, address: text(200) },
      check: (b) => { if (!b.name.trim()) fail(400, 'Indiquez un nom.'); },
    },
    prevention: {
      cols: { kind: 'kind', title: 'title', lastOn: 'last_on', everyMonths: 'every_months', appointmentOn: 'appointment_on', remind: 'remind' }, order: 'created_at',
      schema: { kind: { enum: [...Object.keys(PREVENTION), 'autre'] }, title: str(1, 100), lastOn: orNull(date), everyMonths: orNull({ type: 'integer', minimum: 1, maximum: 240 }), appointmentOn: orNull(date), remind: { type: 'boolean' } },
      check: (b) => { if (!b.title.trim()) fail(400, 'Indiquez un nom.'); if (b.lastOn > iso()) fail(400, 'Le dernier passage ne peut pas être dans le futur.'); },
    },
    vaccinations: {
      cols: { vaccine: 'vaccine', givenOn: 'given_on', product: 'product', lot: 'lot', practitioner: 'practitioner' }, order: 'given_on DESC, created_at DESC',
      schema: { vaccine: { enum: Object.keys(VACCINES) }, givenOn: date, product: text(100), lot: text(60), practitioner: text(100) },
      check: (b, p) => { if (b.givenOn > iso() || b.givenOn < p.birthDate) fail(400, 'Vérifiez la date du vaccin.'); },
    },
  };
  const load = async (name, pid) => { const T = TABLES[name]; return (await q(`SELECT * FROM ${name} WHERE profile_id = $1 ORDER BY ${T.order}`, [pid])).map((x) => ({ id: x.id, ...Object.fromEntries(Object.entries(T.cols).map(([k, c]) => [k, x[c]])) })); };
  const all = async (pid) => ({ contacts: await load('contacts', pid), prevention: await load('prevention', pid), vaccinations: await load('vaccinations', pid) });

  r.get('/api/profiles/:id/care', { schema: { params: obj({ id: uuid }) } }, async (req) => all((await own(req)).id));
  for (const [name, T] of Object.entries(TABLES)) {
    const keys = Object.keys(T.cols), cols = keys.map((k) => T.cols[k]), body = obj(T.schema), vals = (b) => keys.map((k) => (typeof b[k] === 'string' ? b[k].trim() : b[k]));
    r.post(`/api/profiles/:id/${name}`, { schema: { params: obj({ id: uuid }), body } }, async (req, reply) => {
      const p = await own(req); T.check(req.body, p);
      if ((await q(`SELECT count(*)::int n FROM ${name} WHERE profile_id = $1`, [p.id]))[0].n >= MAX) fail(400, 'Nombre maximal de lignes atteint.');
      const [x] = await q(`INSERT INTO ${name} (profile_id, ${cols.join(', ')}) VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')}) ON CONFLICT DO NOTHING RETURNING id`, [p.id, ...vals(req.body)]);
      if (!x) fail(409, 'Ce suivi existe déjà.');
      return reply.code(201).send({ id: x.id });
    });
    const one = { params: obj({ id: uuid, item: uuid }) };
    r.put(`/api/profiles/:id/${name}/:item`, { schema: { ...one, body } }, async (req) => {
      const p = await own(req); T.check(req.body, p);
      const [x] = await q(`UPDATE ${name} SET ${cols.map((c, i) => `${c} = $${i + 3}`).join(', ')} WHERE id = $1 AND profile_id = $2 RETURNING id`, [req.params.item, p.id, ...vals(req.body)]);
      if (!x) fail(404, 'Cette ligne est introuvable.'); return { ok: true };
    });
    r.delete(`/api/profiles/:id/${name}/:item`, { schema: one }, async (req) => {
      const p = await own(req), [x] = await q(`DELETE FROM ${name} WHERE id = $1 AND profile_id = $2 RETURNING id`, [req.params.item, p.id]);
      if (!x) fail(404, 'Cette ligne est introuvable.'); return { ok: true };
    });
  }
  return { all };
}
