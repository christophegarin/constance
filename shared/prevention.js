/** Rendez-vous de prévention. Le rythme proposé cite sa source ; le praticien peut en fixer un autre. */
import { ageAt } from './metrics.js';

/** months : rythme par défaut selon l'âge ; null = une seule fois par tranche d'âge. */
export const PREVENTION = {
  dents: { title: 'Dentiste et détartrage', fits: (a) => a >= 3, months: () => 12, why: 'Un examen au moins une fois par an, même sans douleur. Votre dentiste peut demander un détartrage plus fréquent, par exemple tous les 6 mois.', sources: ['ameliDents', 'spDents'] },
  enfant: { title: 'Examen obligatoire de l’enfant', fits: (a) => a < 17, months: (a) => (a >= 2 && a < 6 ? 12 : null), why: '20 examens de la naissance à 16 ans : 8 jours, 2e semaine, chaque mois de 1 à 5 mois, 8, 11 et 12 mois, 16 à 18 mois, 23 à 24 mois, chaque année de 2 à 5 ans, puis à 6 ans, 8 ou 9 ans, 11 à 13 ans et 15 ou 16 ans.', sources: ['spEnfant'] },
  sein: { title: 'Dépistage du cancer du sein', fits: (a, s) => s === 'F' && a >= 50 && a <= 74, months: () => 24, why: 'Mammographie et examen clinique tous les 2 ans, de 50 à 74 ans.', sources: ['incaDepistage'] },
  col: { title: 'Dépistage du cancer du col de l’utérus', fits: (a, s) => s === 'F' && a >= 25 && a <= 65, months: (a) => (a < 30 ? 36 : 60), why: 'De 25 à 29 ans : deux examens à 1 an d’intervalle, puis 3 ans plus tard. De 30 à 65 ans : un test HPV tous les 5 ans.', sources: ['incaDepistage'] },
  colorectal: { title: 'Dépistage du cancer colorectal', fits: (a) => a >= 50 && a <= 74, months: () => 24, why: 'Test à faire chez soi tous les 2 ans, de 50 à 74 ans.', sources: ['incaDepistage'] },
  vue: { title: 'Contrôle de la vue', fits: (a) => a >= 50, months: () => 24, why: 'À partir de 50 ans, un contrôle tous les 1 à 2 ans permet de repérer un glaucome ou une DMLA.', sources: ['ameliVue'] },
  bilan: { title: 'Mon bilan prévention', fits: (a) => [[18, 25], [45, 50], [60, 65], [70, 75]].some(([x, y]) => a >= x && a <= y), months: () => null, why: 'Un rendez-vous pris en charge à 100 %, une fois par tranche d’âge : 18 à 25, 45 à 50, 60 à 65 et 70 à 75 ans.', sources: ['mbp'] },
};
export const preventionFor = (p, at) => { const a = ageAt(p.birthDate, at); return Object.keys(PREVENTION).filter((k) => PREVENTION[k].fits(a, p.sex)); };
export const defaultMonths = (kind, p, at) => PREVENTION[kind]?.months(ageAt(p.birthDate, at)) ?? null;

/** Ajoute des mois à 'AAAA-MM-JJ', ramené au dernier jour du mois si besoin. */
export function plusMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number), last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
/** Prochaine échéance d'un suivi : rendez-vous pris, sinon dernier passage + rythme. */
export const dueOn = (x) => x.appointmentOn ?? (x.lastOn && x.everyMonths ? plusMonths(x.lastOn, x.everyMonths) : null);

/** Alarmes d'un suivi, en heure locale. */
export function preventionAlarms(x, from = new Date()) {
  if (!x.remind) return [];
  const due = dueOn(x); if (!due) return [];
  const [y, m, d] = due.split('-').map(Number), at = (dd, h) => new Date(y, m - 1, d + dd, h);
  return (x.appointmentOn ? [[at(-1, 18), 'Rendez-vous demain'], [at(0, 8), 'Rendez-vous aujourd’hui']] : [[at(-30, 10), 'Pensez à prendre rendez-vous'], [at(0, 10), 'Rendez-vous à prendre']]).filter(([t]) => t > from);
}
