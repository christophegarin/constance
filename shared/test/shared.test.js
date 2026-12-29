import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, averageReadings, bpSeries, ageAt, valueAt, occurrences, seriesTimes, cleanSchedule, seriesStarts, currentSeries, withDefaults, kindsFor, references, plusMonths, dueOn, preventionFor, preventionAlarms, vaccinePlan, VACCINES } from '../index.js';

const adult = { sex: 'F', birthDate: '1980-05-10', heightCm: 170 };
const kid = { sex: 'M', birthDate: '2016-06-01', heightCm: 140 };
const m = (kind, value, value2) => ({ kind, value, value2, measuredAt: '2026-06-01T10:00:00Z' });
const lvl = (...a) => evaluate(m(...a), adult).level;

test('tension : bornes 135/85 et 180/110', () => {
  assert.equal(lvl('ta', 134, 84), 'ok');
  assert.equal(lvl('ta', 135, 70), 'warn');
  assert.equal(lvl('ta', 120, 85), 'warn');
  assert.equal(lvl('ta', 180, 70), 'alert');
  assert.equal(lvl('ta', 150, 110), 'alert');
  assert.equal(evaluate(m('ta', 150, 95), kid).level, 'none');
});
test('oxygène, pouls, glycémie', () => {
  assert.deepEqual([95, 94, 91, 90].map((v) => lvl('spo2', v)), ['ok', 'warn', 'warn', 'alert']);
  assert.deepEqual([49, 50, 100, 101].map((v) => lvl('fc', v)), ['warn', 'ok', 'ok', 'warn']);
  assert.deepEqual([1.09, 1.1, 1.26].map((v) => evaluate(m('gly', v), adult).title), ['Sous 1,10 g/L', 'Zone de prédiabète', 'Glycémie élevée']);
});
test('IMC adulte et enfant', () => {
  assert.match(evaluate(m('poids', 72.25), adult).title, /surpoids/); // 25,0
  assert.equal(lvl('poids', 60), 'ok');
  assert.match(evaluate(m('poids', 50), kid).title, /obésité pour l’âge/); // 25,5 à 10 ans
  assert.equal(evaluate(m('poids', 32), kid).level, 'none');
  // Taille en vigueur à la date de la mesure
  const h = [{ value: 120, measuredAt: '2025-01-01' }, { value: 150, measuredAt: '2026-05-01' }];
  assert.match(evaluate({ ...m('poids', 30), measuredAt: '2025-02-01T10:00Z' }, kid, h).title, /20,8/);
});
test('OMS : médiane et +2 écarts-types à 19 ans proches de 30', () => {
  assert.equal(valueAt('bmi', 'M', 60, 0), 15.2679);
  assert.ok(Math.abs(valueAt('bmi', 'M', 228, 2) - 29.7) < 0.2);
  assert.equal(valueAt('bmi', 'M', 30, 0), null);
});
test('moyenne des 3 prises', () => {
  assert.deepEqual(averageReadings([[142, 90, 70], [138, 88, null], [137, 86, 73]]), { value: 139, value2: 88, pulse: 72 });
});
test('règle des 3', () => {
  const local = (t) => ({ day: t.slice(0, 10), hour: +t.slice(11, 13) });
  const s = bpSeries('2026-06-01', [['2026-06-01T07:00', 130], ['2026-06-01T07:30', 150], ['2026-06-02T21:00', 140], ['2026-06-04T07:00', 199]].map(([measuredAt, value]) => ({ kind: 'ta', value, value2: 80, measuredAt })), local);
  assert.equal(s.count, 2);
  assert.equal(s.mean.value, 135);
  assert.ok(s.slots[3]);
});
test('âge le jour anniversaire', () => {
  assert.equal(ageAt('2008-06-01', new Date(2026, 5, 1)), 18);
  assert.equal(ageAt('2008-06-02', new Date(2026, 5, 1)), 17);
});
test('rappels', () => {
  const iso = (t) => `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()} ${t.getHours()}`;
  assert.deepEqual(occurrences({ freq: 'monthly', time: '08:00', start: '2026-01-31' }, new Date(2026, 0, 31, 9), 2).map(iso), ['2026-2-28 8', '2026-3-31 8']);
  assert.deepEqual(occurrences({ freq: 'daily', time: '08:00', start: '2026-01-01' }, new Date(2026, 5, 1, 7), 2).map(iso), ['2026-6-1 8', '2026-6-2 8']);
  assert.equal(seriesTimes('2026-06-01', { morning: '07:30', evening: '21:30' }, new Date(2026, 5, 1, 12)).length, 5);
  assert.equal(cleanSchedule('poids', { freq: 'constructor', time: '08:00', start: '2026-01-01' }), null);
  assert.equal(cleanSchedule('ta', { morning: '25:00', evening: '21:00' }), null);
});
test('séries de tension périodiques', () => {
  const s = { freq: 'every3months', start: '2026-01-10', morning: '07:30', evening: '21:30' }, on = { enabled: true, schedule: s };
  assert.deepEqual(cleanSchedule('ta', s), s);
  assert.equal(cleanSchedule('ta', { ...s, freq: 'daily' }), null);
  assert.deepEqual(seriesStarts(s, new Date(2026, 3, 12, 9), 2), ['2026-04-10', '2026-07-10']); // la série en cours compte
  assert.deepEqual(seriesStarts(s, new Date(2026, 3, 10, 9), 1, 0), ['2026-07-10']);
  assert.deepEqual(seriesStarts({ ...s, freq: 'none' }), []);
  assert.equal(currentSeries(null, on, new Date(2026, 3, 10, 6)), '2026-04-10');
  assert.equal(currentSeries('2026-04-15', on, new Date(2026, 3, 15)), '2026-04-15');
  assert.equal(currentSeries(null, on, new Date(2026, 4, 10)), null);
  assert.equal(currentSeries(null, { ...on, enabled: false }, new Date(2026, 3, 10)), null);
});
test('rappels actifs par défaut', () => {
  const p = { birthDate: '1980-01-01', bpSeriesStart: null }, get = (l, k) => l.find((r) => r.kind === k), d = withDefaults(p, '2026-01-01', []);
  assert.deepEqual(d.map((r) => [r.kind, r.enabled, r.schedule.freq, r.schedule.start]), [['ta', true, 'every3months', '2026-01-08'], ['poids', true, 'monthly', '2026-01-01'], ['tt', true, 'yearly', '2026-01-15']]);
  const off = { kind: 'poids', enabled: false, schedule: { freq: 'weekly', time: '08:00', start: '2026-01-01' } };
  assert.deepEqual(withDefaults(p, '2026-01-01', [off]).filter((r) => r.kind === 'poids'), [off]); // un choix enregistré gagne
  const old = withDefaults({ ...p, bpSeriesStart: '2026-03-01' }, '2026-01-01', [{ kind: 'ta', enabled: true, schedule: { morning: '06:00', evening: '20:00' } }]);
  assert.deepEqual(get(old, 'ta').schedule, { freq: 'every3months', morning: '06:00', evening: '20:00', start: '2026-03-01' });
  assert.deepEqual(withDefaults({ birthDate: `${new Date().getFullYear() - 8}-01-01`, bpSeriesStart: null }, '2026-01-01', []), []);
});
test('toutes les sources citées existent', async () => {
  const { SOURCES, REMINDERS, PREVENTION } = await import('../index.js'), { readFileSync } = await import('node:fs');
  const code = readFileSync(new URL('../metrics.js', import.meta.url), 'utf8').split('export const URGENCE')[1];
  const cited = [...code.matchAll(/'((?:ameli|has|oms|ffc|ffd|cnam|sfmu)[A-Za-z0-9]*)'/g)].map((x) => x[1]).concat(Object.values(REMINDERS).flatMap((x) => x.sources), Object.values(PREVENTION).flatMap((x) => x.sources));
  assert.ok(cited.length > 20); for (const k of cited) assert.ok(SOURCES[k], k);
});
test('la taille n’est proposée qu’aux mineurs', () => {
  assert.ok(!kindsFor(adult).includes('taille'));
  assert.ok(kindsFor({ ...kid, birthDate: '2020-01-01' }).includes('taille'));
});
test('valeurs extrêmes : médecin ou 15', () => {
  const call = (p, ...a) => evaluate(m(...a), p).call, at = (list, f) => list.map(f);
  assert.deepEqual(at([[220, 90], [219, 90], [180, 90], [179, 109], [150, 110], [91, 60], [90, 60], [71, 40], [70, 40]], (x) => call(adult, 'ta', ...x)), ['15', 'medecin', 'medecin', null, 'medecin', null, 'medecin', 'medecin', '15']);
  assert.deepEqual(at([130, 129, 41, 40], (v) => call(adult, 'fc', v)), ['15', null, null, '15']);
  assert.deepEqual(at([91, 90], (v) => call(adult, 'spo2', v)), [null, '15']);
  assert.deepEqual(at([0.69, 0.7, 2.49, 2.5], (v) => call(adult, 'gly', v)), ['medecin', null, null, 'medecin']);
  assert.deepEqual(at([35.2, 35.3, 39.9, 40], (v) => call(adult, 'temp', v)), ['15', null, null, 'medecin']);
  assert.deepEqual(at([45, 159, 160], (v) => call(kid, 'fc', v)), [null, null, '15']);
  assert.equal(call({ ...kid, birthDate: '2026-04-15' }, 'temp', 38.1), '15');
});
test('objectif de tension personnel, sans masquer les alertes', () => {
  const p = { ...adult, bpTarget: { sys: 145, dia: 90 } }, e = (...a) => evaluate(m('ta', ...a), p);
  assert.equal(e(140, 88).level, 'ok'); assert.equal(e(145, 80).level, 'warn'); assert.equal(e(130, 90).level, 'warn'); assert.equal(e(180, 80).call, 'medecin');
  assert.deepEqual(references('ta', p).map((r) => r[0]), [145, 90]); assert.deepEqual(references('ta', adult).map((r) => r[0]), [135, 85]);
});
test('prévention : échéances', () => {
  assert.equal(plusMonths('2026-08-31', 6), '2027-02-28'); assert.equal(plusMonths('2026-12-15', 1), '2027-01-15'); assert.equal(plusMonths('2026-12-15', 12), '2027-12-15');
  assert.equal(dueOn({ lastOn: '2026-01-10', everyMonths: 6, appointmentOn: null }), '2026-07-10');
  assert.equal(dueOn({ lastOn: '2026-01-10', everyMonths: 6, appointmentOn: '2026-08-01' }), '2026-08-01');
  const on = new Date(2026, 5, 1);
  assert.deepEqual(preventionFor({ sex: 'F', birthDate: '1970-01-01' }, on), ['dents', 'sein', 'col', 'colorectal', 'vue']);
  assert.deepEqual(preventionFor({ sex: 'M', birthDate: '2016-01-01' }, on), ['dents', 'enfant']);
  assert.equal(preventionAlarms({ lastOn: '2026-01-10', everyMonths: 6, appointmentOn: null, remind: true }, on).length, 2);
  assert.equal(preventionAlarms({ lastOn: '2026-01-10', everyMonths: 6, appointmentOn: null, remind: false }, on).length, 0);
});
test('vaccins : étape en cours, faite ou à venir', () => {
  const st = (birth, rec, id, day = '2026-06-01') => vaccinePlan(birth, rec.map(([vaccine, givenOn]) => ({ vaccine, givenOn })), day).filter((x) => x.id === id).map((x) => `${x.status}:${x.age}`);
  assert.deepEqual(st('1980-05-10', [], 'dtcap'), ['check:540', 'later:780']);
  assert.deepEqual(st('1980-05-10', [['dtcap', '2025-06-01']], 'dtcap'), ['done:540', 'later:780']); // dose des 45 ans
  assert.deepEqual(st('1980-05-10', [['dtcap', '2005-06-01']], 'dtcap'), ['check:540', 'later:780']);
  assert.deepEqual(st('1950-01-01', [['grippe', '2025-11-01']], 'grippe'), ['done:undefined']); assert.deepEqual(st('1950-01-01', [['grippe', '2024-11-01']], 'grippe'), ['check:null']);
  assert.deepEqual(st('2026-02-01', [['hepb', '2026-04-03']], 'hepb', '2026-04-20'), ['done:2', 'later:4']);
  assert.deepEqual(st('2026-02-01', [['hepb', '2026-04-03']], 'hepb', '2026-06-20'), ['check:4', 'later:11']);
  assert.deepEqual(st('1980-05-10', [], 'rota'), []); assert.deepEqual(st('1980-05-10', [], 'pneumo'), ['later:780']); assert.deepEqual(st('2016-06-01', [], 'ror'), ['check:16']);
  assert.ok(vaccinePlan('1960-01-01', [], '2026-06-01').every((x) => VACCINES[x.id]));
});
