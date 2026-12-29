import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, averageReadings, bpSeries, ageAt, valueAt, occurrences, seriesTimes, cleanSchedule, kindsFor } from '../index.js';

const adult = { sex: 'F', birthDate: '1980-05-10', heightCm: 170, extraMetrics: [] };
const kid = { sex: 'M', birthDate: '2016-06-01', heightCm: 140, extraMetrics: [] };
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
test('toutes les sources citées existent', async () => {
  const { SOURCES, REMINDERS } = await import('../index.js'), { readFileSync } = await import('node:fs');
  const code = readFileSync(new URL('../metrics.js', import.meta.url), 'utf8').split('export const URGENCE')[1];
  const cited = [...code.matchAll(/'((?:ameli|has|oms|ffc|cnam)[A-Za-z0-9]*)'/g)].map((x) => x[1]).concat(Object.values(REMINDERS).flatMap((x) => x.sources));
  assert.ok(cited.length > 20); for (const k of cited) assert.ok(SOURCES[k], k);
});
test('la taille n’est proposée qu’aux mineurs', () => {
  assert.ok(!kindsFor(adult).includes('taille'));
  assert.ok(kindsFor({ ...kid, birthDate: '2020-01-01' }).includes('taille'));
});
