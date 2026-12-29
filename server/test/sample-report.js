/** Aperçu manuel : node server/test/sample-report.js sortie.pdf (données fictives). */
import { writeFileSync } from 'node:fs';
import { buildPdf } from '../src/report.js';
const w = (i, k) => Math.sin(i * 12.9 + k * 7.7), t = (d) => new Date(Date.now() - d * 864e5).toISOString(), measurements = [];
for (let i = 30; i >= 1; i--) {
  const a = Math.round(130 + i / 3 + 3 * w(i, 1)), b = Math.round(81 + i / 4 + 2 * w(i, 2));
  measurements.push({ kind: 'ta', value: a, value2: b, readings: [[a + 3, b + 1, 70], [a - 1, b, 71], [a - 2, b - 1, 69]], measuredAt: t(i * 3) }, { kind: 'fc', value: Math.round(70 + 4 * w(i, 3)), measuredAt: t(i * 3) });
}
for (let i = 8; i >= 0; i--) measurements.push({ kind: 'poids', value: +(72 + i * 0.3).toFixed(1), measuredAt: t(i * 10) });
const day = (d) => t(d).slice(0, 10);
writeFileSync(process.argv[2], await buildPdf({ profile: { name: 'Camille Moreau', sex: 'F', birthDate: '1983-01-14', heightCm: 168, extraMetrics: [] }, measurements, heights: [], kinds: ['ta', 'poids', 'fc'], from: day(92), to: day(0), tz: 'Europe/Paris' }));
