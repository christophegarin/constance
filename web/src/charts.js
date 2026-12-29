import { METRICS, references, dangers, usualRange, childCurves, valueAt, monthsAt, isAdult, bmi, context } from '@constance/shared';
import { fr, dt, hm, esc } from './ui.js';

const D = 864e5;
export const cut = (list, kind, days) => list.filter((m) => m.kind === (kind === 'imc' ? 'poids' : kind) && +new Date(m.measuredAt) > Date.now() - days * D);
let charts = [];
export const resetCharts = () => { charts = []; ro.disconnect(); };

/** Balise d'un graphique ; le tracé se fait à la taille réelle dans observeCharts(). */
export function chart(kind, profile, all, days) {
  const list = cut(all, kind, days), heights = all.filter((m) => m.kind === 'taille');
  if (!list.length) return '<p class="mut">Aucune mesure sur cette période.</p>';
  const name = kind === 'imc' ? 'IMC' : METRICS[kind].name, pts = (f) => list.map((m) => [+new Date(m.measuredAt), f(m)]);
  const series = kind === 'ta' ? [['Systolique', '--s1', pts((m) => m.value)], ['Diastolique', '--s2', pts((m) => m.value2)]]
    : [[name, '--s1', pts((m) => (kind === 'imc' ? bmi(m.value, context(profile, m.measuredAt, heights).heightCm) : m.value))]];
  const [table, curves] = (!isAdult(profile) && childCurves(kind)) || [];
  const span = series[0][2], t0 = span[0][0], t1 = span.at(-1)[0];
  const guides = (curves ?? []).map(([label, z]) => [label, Array.from({ length: 13 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / 12; return [t, valueAt(table, profile.sex, monthsAt(profile.birthDate, t), z)]; }).filter((p) => p[1] != null)]).filter((g) => g[1].length);
  const i = charts.push({ kind, series, guides, refs: references(kind, profile), dangers: dangers(kind, profile), band: usualRange(kind, profile), unit: kind === 'imc' ? 'kg/m²' : METRICS[kind].unit, digits: kind === 'imc' ? 1 : METRICS[kind].digits }) - 1;
  return `${kind === 'ta' ? `<div class="leg">${series.map((s) => `<span><i style="background:var(${s[1]})"></i>${s[0]}</span>`).join('')}</div>` : ''}<div class="ch"><svg data-c="${i}" role="img" aria-label="Évolution : ${esc(name)}. Les valeurs figurent dans le tableau du Suivi."></svg><div class="tip"></div></div>${curves ? `<p class="mut">${guides.length ? 'Courbes en pointillés : références de croissance de l’OMS, 5 à 19 ans. Le carnet de santé français utilise d’autres courbes, qui peuvent différer.' : 'Les références de l’OMS s’affichent à partir de 5 ans. Avant, utilisez les courbes du carnet de santé.'}</p>` : ''}`;
}
export function table(kind, profile, all, days) {
  const heights = all.filter((m) => m.kind === 'taille'), a = cut(all, kind, days).toReversed();
  const v = (m) => (kind === 'imc' ? fr(bmi(m.value, context(profile, m.measuredAt, heights).heightCm), 1) : kind === 'ta' ? `${m.value}/${m.value2}` : fr(m.value, METRICS[kind].digits));
  return `<details id="tab"><summary>Voir les mesures en tableau (${a.length})</summary><table><tr><th>Date</th><th>Heure</th><th>${kind === 'imc' ? 'IMC' : METRICS[kind].short}</th><th><span class="vh">Action</span></th></tr>${a.map((m) => `<tr><td>${dt(m.measuredAt, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${hm(m.measuredAt)}</td><td>${v(m)}</td><td>${kind === 'imc' ? '' : `<button data-a="del:${m.id}" aria-label="Supprimer la mesure du ${dt(m.measuredAt)} à ${hm(m.measuredAt)}">Supprimer</button>`}</td></tr>`).join('')}</table></details>`;
}

function draw(g) {
  const o = charts[g.dataset.c], W = g.clientWidth, H = g.clientHeight; if (!o || !W) return;
  const main = o.series.flatMap((s) => s[2].map((p) => p[1])), all = main.concat(o.refs.map((r) => r[0]), o.guides.flatMap((c) => c[1].map((p) => p[1])));
  let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.14 || 2; lo -= pad; hi += pad;
  const ax = METRICS[o.kind]?.axis; if (ax) { lo = Math.min(lo, ax[0]); hi = Math.max(hi, ax[1]); } if (o.kind === 'spo2') hi = 100.6;
  const gap = (hi - lo) * 0.2, near = o.dangers.filter((r, i) => { const v = o.kind === 'ta' ? o.series[i][2].map((p) => p[1]) : main; return r[0] >= Math.min(...v) - gap && r[0] <= Math.max(...v) + gap; }), refs = [...o.refs, ...near.map((r) => [...r, true])];
  for (const r of near) { lo = Math.min(lo, r[0] - pad / 2); hi = Math.max(hi, r[0] + pad / 2); }
  const step = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => (hi - lo) / s <= 6) || 100, T = o.series[0][2].map((p) => p[0]), t0 = T[0], t1 = T.at(-1), L = 42, R = W - 48;
  const x = (t) => (t1 === t0 ? (L + R) / 2 : L + 8 + ((t - t0) / (t1 - t0)) * (R - L - 8)), y = (v) => H - 28 - ((v - lo) / (hi - lo)) * (H - 44), path = (p) => p.map((q) => `${x(q[0]).toFixed(1)} ${y(q[1]).toFixed(1)}`).join('L');
  let h = o.band ? `<path d="M${L} ${y(o.band[1])}H${W}V${y(o.band[0])}H${L}z" fill="var(--okb)"/>` : '';
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) h += `<path d="M${L} ${y(v)}H${W}" stroke="var(--line)"/><text x="0" y="${y(v) + 5}">${fr(v, step < 1 ? (step < 0.1 ? 2 : 1) : 0)}</text>`;
  const same = dt(t0) === dt(t1), n = t1 === t0 || same ? 1 : Math.min(W < 500 ? 3 : 5, Math.round((t1 - t0) / D) + 1), fmt = (t1 - t0) / D > 300 ? { month: 'short', year: '2-digit' } : undefined;
  for (let i = 0; i < n; i++) { const t = n === 1 ? (t0 + t1) / 2 : t0 + ((t1 - t0) * i) / (n - 1); h += `<text x="${x(t)}" y="${H - 6}" text-anchor="${n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${dt(t, fmt)}</text>`; }
  for (const r of refs) h += `<path d="M${L} ${y(r[0])}H${W}" stroke="var(${r[2] ? '--al' : '--mut'})" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  for (const c of o.guides) h += `<path d="${c[1].length > 1 && t1 > t0 ? `M${path(c[1])}` : `M${L} ${y(c[1][0][1])}H${W}`}" fill="none" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
  for (const [, color, p] of o.series) {
    const e = p.at(-1);
    h += `<path d="M${path(p)}" fill="none" stroke="var(${color})" stroke-width="2" stroke-linejoin="round"/>${p.length < 16 ? p.map((q) => `<circle cx="${x(q[0])}" cy="${y(q[1])}" r="4" fill="var(${color})" stroke="var(--bg)" stroke-width="2"/>`).join('') : ''}<circle cx="${x(e[0])}" cy="${y(e[1])}" r="5" fill="var(${color})" stroke="var(--bg)" stroke-width="2"/><text x="${x(e[0]) + 9}" y="${y(e[1]) + 5}" style="fill:var(--ink);font-weight:600">${fr(e[1], o.digits)}</text>`;
  }
  const label = (v, s, red) => `<text x="${L + 6}" y="${y(v) + (o.kind === 'ta' || v === 18.5 || (o.kind === 'fc' && v < 60) || (o.kind === 'gly' && v < 1) || (o.kind === 'spo2' && red) ? 18 : -6)}" style="${red ? 'fill:var(--al);' : ''}paint-order:stroke;stroke:var(--bg);stroke-width:4px">${s}</text>`;
  if (o.band) h += label(o.band[0], o.band[2]).replace(/ y="[^"]*"/, ` y="${(y(o.band[1])) - 6}"`);
  for (const r of refs) h += label(...r);
  for (const c of o.guides) h += label(c[1][0][1], c[0]);
  g.innerHTML = `${h}<path d="" stroke="var(--mut)"/>`;
  const tip = g.nextElementSibling;
  g.onpointermove = (e) => {
    const X = e.clientX - g.getBoundingClientRect().left; let b = 0; T.forEach((t, i) => { if (Math.abs(x(t) - X) < Math.abs(x(T[b]) - X)) b = i; });
    g.lastChild.setAttribute('d', `M${x(T[b])} 8V${H - 28}`); tip.textContent = `${dt(T[b])} : ${o.series.map((s) => fr(s[2][b][1], o.digits)).join('/')} ${o.unit}`; tip.style.display = 'block';
    tip.style.left = `${Math.max(0, Math.min(W - tip.offsetWidth, x(T[b]) - tip.offsetWidth / 2))}px`;
  };
  g.onpointerleave = () => { tip.style.display = 'none'; g.lastChild.setAttribute('d', ''); };
}
const ro = new ResizeObserver((es) => es.forEach((e) => draw(e.target)));
export const observeCharts = (root) => root.querySelectorAll('svg[data-c]').forEach((g) => ro.observe(g));
