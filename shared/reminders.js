/** Rappels. Les rythmes par défaut citent leur source, ou disent qu'ils n'en ont pas. */
import { ageAt } from './metrics.js';

export const FREQS = { daily: 'Chaque jour', weekly: 'Chaque semaine', monthly: 'Chaque mois', every3months: 'Tous les 3 mois', every4months: 'Tous les 4 mois', every6months: 'Tous les 6 mois', yearly: 'Chaque année' };
/** Rythmes proposés pour les séries de tension de 3 jours. */
export const SERIES_FREQS = { monthly: FREQS.monthly, every3months: FREQS.every3months, every6months: FREQS.every6months, yearly: FREQS.yearly, none: 'Seulement à ma demande' };

export const REMINDERS = {
  ta: { title: 'Tension : matin et soir pendant 3 jours', why: 'Trois mesures avant le petit-déjeuner et les médicaments, trois avant le coucher. Une mesure par an est recommandée à tous, même sans symptôme. En cas d’hypertension, la HAS prévoit un contrôle chaque mois jusqu’à l’objectif, puis une consultation tous les 3 à 6 mois avec des mesures récentes faites à domicile. Le rythme de 3 mois proposé par défaut s’en inspire : ajustez-le avec votre médecin.', sources: ['hasTA', 'cnamTA'], notif: 'C’est l’heure de votre tension', body: 'Asseyez-vous 5 minutes au calme avant la première prise.', def: { freq: 'every3months', morning: '07:30', evening: '21:30' }, first: 7, on: true },
  poids: { title: 'Poids', why: 'La HAS fixe un minimum d’une fois par an chez l’adulte. Le rappel mensuel, actif par défaut, est un réglage de confort.', sources: ['hasGuide'], notif: 'C’est le jour de la pesée', body: 'Notez votre poids dans Constance.', def: { freq: 'monthly', time: '08:00' }, first: 0, on: true },
  taille: { title: 'Taille et poids de l’enfant', why: 'La HAS préconise de surveiller l’IMC de l’enfant au moins 2 ou 3 fois par an.', sources: ['hasEnf'], notif: 'Taille et poids à mesurer', body: 'Notez les nouvelles mesures dans Constance.', def: { freq: 'every4months', time: '10:00' }, on: false },
  fc: { title: 'Rythme cardiaque', why: 'Aucun rythme officiel retenu. Votre pouls peut être noté avec chaque prise de tension.', sources: [], notif: 'Pouls à mesurer', body: 'Mesurez au repos.', def: { freq: 'weekly', time: '08:00' }, on: false },
  spo2: { title: 'Oxymètre de pouls', why: 'Aucun rythme officiel trouvé hors maladie. À activer si votre médecin le demande.', sources: [], notif: 'Oxygène à mesurer', body: 'Mains réchauffées, sans vernis.', def: { freq: 'daily', time: '09:00' }, on: false },
  gly: { title: 'Glycémie à jeun', why: 'Suivez le rythme fixé par votre médecin.', sources: [], notif: 'Glycémie à mesurer', body: 'Mesurez à jeun.', def: { freq: 'daily', time: '07:30' }, on: false },
  tt: { title: 'Tour de taille', why: 'La HAS propose de le mesurer au moins une fois par an.', sources: ['hasGuide'], notif: 'Tour de taille à mesurer', body: 'Notez la mesure dans Constance.', def: { freq: 'yearly', time: '08:00' }, first: 14, on: true },
  vaccins: { title: 'Vaccins', why: '', sources: [], notif: 'Vaccin à prévoir', body: '', def: {}, on: false },
};

export const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
/** Valide et nettoie un réglage reçu du client, ou null. */
export function cleanSchedule(kind, s) {
  if (!REMINDERS[kind] || typeof s !== 'object' || !s) return null;
  if (kind === 'vaccins') return {};
  const started = /^\d{4}-\d\d-\d\d$/.test(s.start ?? '') && !Number.isNaN(Date.parse(s.start));
  if (kind === 'ta') {
    if (!validTime(s.morning) || !validTime(s.evening)) return null;
    if (s.freq === undefined) return { morning: s.morning, evening: s.evening }; // anciennes versions de l'app
    return Object.hasOwn(SERIES_FREQS, s.freq) && started ? { freq: s.freq, start: s.start, morning: s.morning, evening: s.evening } : null;
  }
  if (!Object.hasOwn(FREQS, s.freq) || !validTime(s.time) || !started) return null;
  return { freq: s.freq, time: s.time, start: s.start };
}

const at = (y, m, d, time) => { const [h, mi] = time.split(':').map(Number); return new Date(y, m, d, h, mi); };
/** Mois décalé, ramené au dernier jour si le jour n'existe pas (31 → 30, 29 février → 28). */
const addMonths = (y, m, d, n, time) => at(y, m + n, Math.min(d, new Date(y, m + n + 1, 0).getDate()), time);

/** Prochaines échéances en heure locale, au plus `count`, strictement après `from`. */
export function occurrences(s, from = new Date(), count = 12) {
  const [y, mo, d] = s.start.split('-').map(Number), m = mo - 1, out = [];
  const step = { monthly: 1, every3months: 3, every4months: 4, every6months: 6, yearly: 12 }[s.freq];
  if (step) {
    let i = Math.max(0, Math.floor(((from.getFullYear() - y) * 12 + from.getMonth() - m) / step) - 1);
    for (; out.length < count; i++) { const t = addMonths(y, m, d, i * step, s.time); if (t > from) out.push(t); }
  } else {
    const days = s.freq === 'weekly' ? 7 : 1;
    let i = Math.max(0, Math.floor((from - at(y, m, d, s.time)) / 864e5 / days) - 1);
    for (; out.length < count; i++) { const t = at(y, m, d + i * days, s.time); if (t > from) out.push(t); }
  }
  return out;
}
/** Les 6 rendez-vous d'une série de tension encore à venir. */
export function seriesTimes(start, s, from = new Date()) {
  const [y, m, d] = start.split('-').map(Number);
  return [0, 1, 2].flatMap((i) => [s.morning, s.evening].map((t) => at(y, m - 1, d + i, t))).filter((t) => t > from);
}

const iso = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
/** Premiers jours des séries de tension périodiques, y compris une série commencée il y a moins de `back` jours. */
export function seriesStarts(s, from = new Date(), count = 4, back = 3) {
  if (!s.start || !Object.hasOwn(SERIES_FREQS, s.freq) || s.freq === 'none') return [];
  return occurrences({ freq: s.freq, start: s.start, time: '12:00' }, at(from.getFullYear(), from.getMonth(), from.getDate() - back, '12:00'), count).map(iso);
}
/** Série à afficher : la plus récente entre celle lancée à la main et celle prévue par le rappel. */
export function currentSeries(manual, r, now = new Date()) {
  const due = r.enabled ? seriesStarts(r.schedule, now, 2, 14).filter((d) => d <= iso(now)).at(-1) : null;
  return [manual, due].filter(Boolean).sort().at(-1) ?? null;
}
/** Rappels d'un profil : ceux qui sont enregistrés, complétés par ceux qui sont actifs par défaut chez l'adulte. */
export function withDefaults(profile, createdOn, saved) {
  const start = (k) => (k === 'ta' && profile.bpSeriesStart) || new Date(Date.parse(createdOn) + REMINDERS[k].first * 864e5).toISOString().slice(0, 10);
  const out = saved.map((r) => (r.kind === 'ta' && !r.schedule.freq ? { ...r, schedule: { ...REMINDERS.ta.def, start: start('ta'), ...r.schedule } } : r));
  if (ageAt(profile.birthDate) < 18) return out;
  for (const [kind, R] of Object.entries(REMINDERS)) if (R.on && !saved.some((r) => r.kind === kind)) out.push({ kind, enabled: true, schedule: { ...R.def, start: start(kind) } });
  return out;
}
