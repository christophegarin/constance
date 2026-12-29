import PDFDocument from 'pdfkit';
import { readFileSync } from 'node:fs';
import { METRICS, SOURCES, format, evaluate, references, isAdult, ageAt, bmi, context, emergencyLines } from '@constance/shared';

// TTF tirés du paquet @fontsource (licence OFL) : pdfkit échoue sur les accents des fichiers woff2.
const font = (w) => readFileSync(new URL(`../assets/atkinson-${w}.ttf`, import.meta.url));
const REG = font(400), BOLD = font(700);
const INK = '#17163a', MUT = '#56557a', LINE = '#d9d8ee', DEEP = '#2b2a7a', S1 = '#4543c9', S2 = '#d9582b';
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// Espaces insécables fines absentes du sous-ensemble de police.
const clean = (s) => String(s).replace(/[\u202f\u2009]/g, '\u00a0').replace(/−/g, '-');
const day = (t, tz, o = { day: '2-digit', month: '2-digit', year: 'numeric' }) => new Date(t).toLocaleDateString('fr-FR', { timeZone: tz, ...o });
const time = (t, tz) => new Date(t).toLocaleTimeString('fr-FR', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
const dateOnly = (d) => day(d + 'T12:00Z', 'UTC', { day: 'numeric', month: 'long', year: 'numeric' });

function chart(doc, series, refs, digits, tz) {
  const x0 = 50, W = 495, H = 130, y0 = doc.y + 4, L = x0 + 34, Rr = x0 + W - 36;
  const vals = series.flatMap((s) => s.pts.map((p) => p[1])).concat(refs.map((r) => r[0]));
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.15 || 2; lo -= pad; hi += pad;
  const step = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => (hi - lo) / s <= 5) ?? 100;
  const T = series[0].pts.map((p) => p[0]), a = T[0], b = T.at(-1);
  const x = (t) => (a === b ? (L + Rr) / 2 : L + 6 + ((t - a) / (b - a)) * (Rr - L - 6)), y = (v) => y0 + H - 16 - ((v - lo) / (hi - lo)) * (H - 24);
  const text = (s, tx, ty, o = {}) => doc.text(clean(s), tx, ty, { lineBreak: false, ...o });
  doc.save().fontSize(8).font('R');
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
    doc.moveTo(L, y(v)).lineTo(x0 + W, y(v)).lineWidth(0.5).strokeColor(LINE).stroke();
    doc.fillColor(MUT); text(v.toLocaleString('fr-FR', { minimumFractionDigits: step < 1 ? (step < 0.1 ? 2 : 1) : 0, maximumFractionDigits: 2 }), x0, y(v) - 4);
  }
  for (const [v, label] of refs) {
    doc.moveTo(L, y(v)).lineTo(x0 + W, y(v)).lineWidth(1).dash(4, { space: 3 }).strokeColor(MUT).stroke().undash();
    doc.fillColor(MUT); text(label, L + 4, y(v) + 2);
  }
  for (const s of series) {
    s.pts.forEach(([t, v], i) => (i ? doc.lineTo(x(t), y(v)) : doc.moveTo(x(t), y(v))));
    doc.lineWidth(1.5).strokeColor(s.color).stroke();
    if (s.pts.length < 25) s.pts.forEach(([t, v]) => doc.circle(x(t), y(v), 2).fill(s.color));
    const e = s.pts.at(-1); doc.circle(x(e[0]), y(e[1]), 3).fill(s.color); doc.font('B').fillColor(INK);
    text(e[1].toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits }), x(e[0]) + 6, y(e[1]) - 4); doc.font('R');
  }
  doc.fillColor(MUT); text(day(a, tz), L, y0 + H - 9); if (b !== a) text(day(b, tz), Rr - 44, y0 + H - 9);
  doc.restore(); doc.x = 50; doc.y = y0 + H + 8;
}

/** data : { profile, measurements (période, constantes choisies), heights (toutes), kinds, from, to, tz } */
export function buildPdf({ profile, measurements, heights, kinds, from, to, tz }) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true, info: { Title: 'Relevé de constantes', Author: 'Constance' }, lang: 'fr' });
  const chunks = []; doc.on('data', (c) => chunks.push(c));
  const done = new Promise((ok, ko) => { doc.on('end', () => ok(Buffer.concat(chunks))); doc.on('error', ko); });
  doc.registerFont('R', REG); doc.registerFont('B', BOLD);
  const room = (h) => { if (doc.y + h > 770) doc.addPage(); };
  const by = (k) => measurements.filter((m) => m.kind === k);

  doc.font('B').fontSize(20).fillColor(INK).text('Relevé de constantes');
  doc.font('R').fontSize(11).text(clean(`${profile.name}, ${profile.sex === 'F' ? 'née' : 'né'} le ${dateOnly(profile.birthDate)} (${ageAt(profile.birthDate)} ans), ${format('taille', heights.at(-1)?.value ?? profile.heightCm)} cm`));
  doc.fillColor(MUT).text(`Période : du ${dateOnly(from)} au ${dateOnly(to)}`);
  doc.moveDown(0.5); doc.rect(50, doc.y, 495, 2.5).fill(DEEP); doc.y += 14;

  const row = (cells, xs, bold, h = 17) => {
    const y = doc.y; doc.font(bold ? 'B' : 'R').fontSize(10).fillColor(INK);
    cells.forEach((c, i) => doc.text(clean(c), xs[i], y, { width: (xs[i + 1] ?? 545) - xs[i] - 6, height: 13, ellipsis: true }));
    doc.moveTo(50, y + h - 3).lineTo(545, y + h - 3).lineWidth(0.5).strokeColor(LINE).stroke(); doc.x = 50; doc.y = y + h;
  };
  const cols = [50, 185, 285, 385, 485];
  row(['Constante', 'Moyenne', 'Minimum', 'Maximum', 'Mesures'], cols, true);
  for (const k of kinds) {
    const a = by(k); if (!a.length) { row([METRICS[k].name, 'Aucune mesure', '', '', '0'], cols); continue; }
    const v = a.map((m) => m.value), w = a.map((m) => m.value2), u = ` ${METRICS[k].unit}`, f = (g) => format(k, g(v), k === 'ta' ? g(w) : undefined);
    row([METRICS[k].name, f(avg) + u, f((l) => Math.min(...l)), f((l) => Math.max(...l)), String(a.length)], cols);
  }
  doc.moveDown(0.4);
  doc.font('R').fontSize(9).fillColor(MUT);
  if (kinds.includes('ta')) doc.text('Chaque tension est la moyenne de 3 prises consécutives, mesurées à domicile.' + (isAdult(profile) ? (profile.bpTarget ? ` Objectif personnel saisi par le patient comme fixé par son médecin : ${profile.bpTarget.sys}/${profile.bpTarget.dia} mmHg.` : '') + ` Repère d’automesure de l’adulte : 135/85 mmHg (${SOURCES.hasTA[0]}).` : ''), 50);
  doc.text('Mesures saisies par le patient ou son représentant légal, non vérifiées. Ce document n’est pas un diagnostic.', 50);
  doc.moveDown(0.8);

  for (const k of kinds) {
    const a = by(k); if (!a.length) continue;
    const M = METRICS[k], heightAt = (m) => context(profile, m.measuredAt, heights).heightCm;
    room(230); doc.font('B').fontSize(13).fillColor(INK).text(clean(`${M.name} (${M.unit})`), 50);
    if (k === 'ta') {
      const y = doc.y + 3; doc.font('R').fontSize(9);
      doc.rect(50, y + 3, 14, 3).fill(S1).fillColor(MUT).text('Systolique', 68, y, { lineBreak: false }); doc.rect(130, y + 3, 14, 3).fill(S2).fillColor(MUT).text('Diastolique', 148, y, { lineBreak: false });
      doc.y = y + 12;
    }
    const pts = (f) => a.map((m) => [+new Date(m.measuredAt), m[f]]);
    chart(doc, k === 'ta' ? [{ color: S1, pts: pts('value') }, { color: S2, pts: pts('value2') }] : [{ color: S1, pts: pts('value') }], references(k, profile), M.digits, tz);
    const xs = k === 'ta' ? [50, 125, 175, 245, 400] : [50, 125, 175, 285];
    const head = () => row(k === 'ta' ? ['Date', 'Heure', 'Moyenne', 'Trois prises', 'Lecture'] : k === 'poids' ? ['Date', 'Heure', 'Valeur', 'IMC'] : ['Date', 'Heure', 'Valeur', 'Lecture'], xs, true);
    head();
    for (const m of a.toReversed()) {
      if (doc.y > 760) { doc.addPage(); head(); }
      const t = evaluate(m, profile, heights).title, d = [day(m.measuredAt, tz), time(m.measuredAt, tz), format(k, m.value, m.value2)];
      row(k === 'ta' ? [...d, (m.readings ?? []).map((r) => `${r[0]}/${r[1]}`).join('  '), t] : k === 'poids' ? [...d, format('poids', bmi(m.value, heightAt(m)))] : [...d, t], xs);
    }
    doc.moveDown(1);
  }

  const n = doc.bufferedPageRange().count;
  for (let i = 0; i < n; i++) {
    doc.switchToPage(i); doc.page.margins.bottom = 0;
    doc.font('R').fontSize(8).fillColor(MUT).text(clean(`Constance, relevé du ${day(Date.now(), tz)}, page ${i + 1} sur ${n}`), 50, 810, { width: 495, align: 'center', lineBreak: false });
  }
  doc.end(); return done;
}

export function buildCsv({ profile, measurements, kinds, heights, tz }) {
  const q = (s) => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return /[;"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  const num = (n) => (n == null ? '' : String(n).replace('.', ','));
  const lines = [['personne', 'date', 'heure', 'constante', 'valeur', 'diastolique', 'unite', 'imc', 'prises', 'lecture']];
  for (const m of measurements) if (kinds.includes(m.kind)) lines.push([
    profile.name, day(m.measuredAt, tz), time(m.measuredAt, tz), METRICS[m.kind].name, num(m.value), num(m.value2), METRICS[m.kind].unit,
    m.kind === 'poids' ? num(bmi(m.value, context(profile, m.measuredAt, heights).heightCm).toFixed(1)) : '',
    (m.readings ?? []).map((r) => r.filter((x) => x != null).join('/')).join(' '), evaluate(m, profile, heights).title,
  ]);
  return '\ufeff' + lines.map((l) => l.map(q).join(';')).join('\r\n') + '\r\n';
}

/** Fiche d'urgence, à imprimer. */
export function buildEmergencyPdf(profile, e, doctor) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: 'Fiche d’urgence', Author: 'Constance' }, lang: 'fr' }), chunks = [];
  const done = new Promise((ok, ko) => { doc.on('data', (c) => chunks.push(c)); doc.on('end', () => ok(Buffer.concat(chunks))); doc.on('error', ko); });
  doc.registerFont('R', REG); doc.registerFont('B', BOLD);
  doc.rect(0, 0, 596, 104).fill('#b3132f');
  doc.font('B').fontSize(13).fillColor('#fff').text('FICHE D’URGENCE', 50, 26).fontSize(22).text(clean(profile.name), { width: 495, height: 28, ellipsis: true });
  doc.font('R').fontSize(11).text(`${profile.sex === 'F' ? 'Née' : 'Né'} le ${dateOnly(profile.birthDate)}`); doc.x = 50; doc.y = 122;
  const item = (label, value, hot) => {
    doc.font('R').fontSize(12).fillColor(MUT).text(label); doc.font(value ? 'B' : 'R').fontSize(16).fillColor(hot ? '#a5112b' : value ? INK : MUT).text(clean(value ?? 'Non renseigné'));
    doc.moveDown(0.35); const y = doc.y; doc.moveTo(50, y).lineTo(545, y).lineWidth(0.5).strokeColor(LINE).stroke(); doc.moveDown(0.45);
  };
  for (const [l, v, hot] of emergencyLines(e)) if (v || l !== 'À savoir') item(l, v, hot);
  item('Personnes à prévenir', e.people.map((p) => `${p.name}${p.link ? `, ${p.link}` : ''} : ${p.phone}`).join('\n') || null);
  if (doctor) item('Médecin', `${doctor.name} : ${doctor.phone}`);
  doc.font('R').fontSize(9).fillColor(MUT).text(`Informations déclarées par la personne ou son représentant, mises à jour le ${day(e.updatedAt, 'Europe/Paris')}. Urgence médicale : 15 ou 112. Par SMS : 114.`);
  doc.end(); return done;
}
