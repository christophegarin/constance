/**
 * Calendrier vaccinal 2026, population générale.
 * Source : affiche « Les vaccins à tous les âges, calendrier 2026 », Santé publique France.
 * À relire chaque année au printemps. Les situations à risque et le rattrapage relèvent d'un professionnel.
 */
import { plusMonths } from './prevention.js';

export const CALENDAR_YEAR = 2026;
const Y = 12;
/** steps : âges en mois. yearly : âge en mois à partir duquel une dose est prévue chaque année. */
export const VACCINES = {
  dtcap: { name: 'Diphtérie, tétanos, poliomyélite, coqueluche', steps: [2, 4, 11, 6 * Y, 11 * Y, 25 * Y, 45 * Y, 65 * Y, 75 * Y, 85 * Y, 95 * Y, 105 * Y], note: 'Après 65 ans, une dose tous les 10 ans.' },
  hib: { name: 'Haemophilus influenzae b', steps: [2, 4, 11] },
  hepb: { name: 'Hépatite B', steps: [2, 4, 11] },
  pneumo: { name: 'Pneumocoque', steps: [2, 4, 11, 65 * Y] },
  rota: { name: 'Rotavirus', steps: [2, 3, 4], until: 12, note: '2 ou 3 doses selon le vaccin.' },
  menb: { name: 'Méningocoque B', steps: [3, 5, 12] },
  menacwy: { name: 'Méningocoque ACWY', steps: [6, 12, 11 * Y] },
  ror: { name: 'Rougeole, oreillons, rubéole', steps: [12, 16] },
  hpv: { name: 'Papillomavirus humain (HPV)', steps: [11 * Y], note: '2 doses entre 5 et 13 mois d’intervalle, de 11 à 14 ans.' },
  zona: { name: 'Zona', steps: [65 * Y] },
  grippe: { name: 'Grippe', yearly: 65 * Y, note: 'Une dose tous les ans à partir de 65 ans.' },
  covid: { name: 'Covid-19', yearly: 65 * Y, note: 'Une dose tous les ans à partir de 65 ans, deux à partir de 80 ans.' },
  vrs: { name: 'Virus respiratoire syncytial (VRS)', steps: [75 * Y] },
  bcg: { name: 'BCG (tuberculose)', steps: [], note: 'Dès 1 mois, selon la situation de l’enfant. Demandez à un professionnel.' },
  autre: { name: 'Autre vaccin', steps: [] },
};
export const ageLabel = (m) => (m < 24 ? `${m} mois` : `${m / 12} ans`);

/**
 * Où en est un profil : pour chaque vaccin, l'étape en cours et la suivante.
 * status : done (dose notée dans la période), check (rien de noté), later (à venir).
 */
export function vaccinePlan(birth, records, today) {
  const out = [];
  for (const [id, v] of Object.entries(VACCINES)) {
    const given = records.filter((r) => r.vaccine === id).map((r) => r.givenOn).sort();
    if (v.yearly) {
      const from = plusMonths(birth, v.yearly); if (from > today) continue;
      const last = given.at(-1), next = last && plusMonths(last, 12);
      out.push(next > today ? { id, status: 'done', on: last, next } : { id, status: 'check', age: null, on: null }); continue;
    }
    const at = v.steps.map((m) => [m, plusMonths(birth, m)]), i = at.findLastIndex(([, d]) => d <= today), next = at[i + 1];
    // Rien n'est réclamé à un adulte pour un vaccin de l'enfance, ni après l'âge limite d'un vaccin.
    const over = i >= 0 && ((at[i][0] < 18 * Y && plusMonths(birth, 18 * Y) <= today) || (v.until && plusMonths(birth, v.until) <= today));
    if (i >= 0 && !over) {
      const [age, start] = at[i], end = next?.[1] ?? '9999', prev = at[i - 1]?.[1] ?? '0000';
      // Une dose faite un peu avant l'âge prévu compte pour l'étape : un an d'avance pour les adultes, deux semaines chez le nourrisson.
      const early = age >= 72 ? plusMonths(start, -12) : new Date(Date.parse(start) - 14 * 864e5).toISOString().slice(0, 10);
      const hit = given.findLast((d) => d >= (early > prev ? early : prev) && d < end);
      out.push({ id, status: hit ? 'done' : 'check', age, on: hit ?? null });
    }
    if (next) out.push({ id, status: 'later', age: next[0], on: next[1] });
  }
  return out;
}
/** Alarmes : prochaines étapes prévues dans les 5 ans, à 10 h. */
export const vaccineAlarms = (birth, records, now = new Date()) => {
  const today = new Date(now - now.getTimezoneOffset() * 60e3).toISOString().slice(0, 10), max = plusMonths(today, 60);
  return vaccinePlan(birth, records, today).map((x) => [x.id, x.status === 'later' ? x.on : x.next]).filter(([, d]) => d && d > today && d < max)
    .map(([id, d]) => { const [y, m, j] = d.split('-').map(Number); return [new Date(y, m - 1, j, 10), VACCINES[id].name]; });
};
