import { BMI, HEIGHT } from './who-data.js';

const TABLES = { bmi: BMI, height: HEIGHT };

/** Paramètres LMS pour un âge en mois (interpolation linéaire), ou null hors de 5-19 ans. */
export function lms(table, sex, months) {
  const t = TABLES[table]?.[sex];
  if (!t) return null;
  const i = months - t.from;
  if (!(i >= 0 && i <= t.lms.length - 1)) return null;
  const a = t.lms[Math.floor(i)], b = t.lms[Math.ceil(i)], f = i - Math.floor(i);
  return a.map((x, k) => x + (b[k] - x) * f);
}

/** Valeur correspondant à z écarts-types, méthode LMS. */
export function valueAt(table, sex, months, z) {
  const p = lms(table, sex, months);
  if (!p) return null;
  const [l, m, s] = p;
  return l === 0 ? m * Math.exp(s * z) : m * (1 + l * s * z) ** (1 / l);
}
