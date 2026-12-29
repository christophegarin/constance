/** Fonctions d'affichage communes. Tout texte venant de l'utilisateur passe par esc(). */
import { SOURCES, URGENCE } from '@constance/shared';

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
export const fr = (n, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const dt = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('fr-FR', o);
export const hm = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const long = { day: 'numeric', month: 'long', year: 'numeric' };
/** Date locale 'AAAA-MM-JJ'. */
export const isoDay = (t = new Date()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const num = (s) => { s = String(s ?? '').trim().replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN; };
export const src = (keys) => (keys.length ? `<small>Source : ${keys.map((k) => `<a href="${esc(SOURCES[k][2])}" target="_blank" rel="noopener">${SOURCES[k][0]}</a>`).join(', ')}</small>` : '');
export const advice = (r) => `<div class="adv ${r.level}"><h2>${r.title}</h2>${r.tips.length > 1 ? `<ul>${r.tips.map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p>${r.tips[0]}</p>`}${r.urgent ? `<p><strong>${URGENCE}</strong></p>` : ''}${src(r.sources)}</div>`;
export const LEVELS = { ok: 'Dans les repères', warn: 'À surveiller', alert: 'Avis médical', none: 'Sans repère' };

/* Chiffres 7 segments, comme sur un tensiomètre. */
const SG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'},SP={a:'M5 2h22l-5 5H10z',g:'M7 29l4-3h10l4 3-4 3H11z',d:'M10 51h12l5 5H5z',f:'M3 4l5 5v14l-5 4z',b:'M29 4l-5 5v14l5 4z',e:'M3 31l5 4v14l-5 5z',c:'M29 31l-5 4v14l5 5z'};
export const seg = (n,h)=>{const s=String(n).padStart(3,' ');return`<svg role="img" aria-label="${n}" height="${h}" viewBox="0 0 ${s.length*38} 58">${[...s].map((c,i)=>`<g transform="translate(${i*38+3})">${Object.keys(SP).map(k=>`<path d="${SP[k]}" opacity="${(c==='-'?k==='g':SG[c]?.includes(k))?1:.07}"/>`).join('')}</g>`).join('')}</svg>`};
export const lcd = (a,b,f,t,h=54)=>`<div class="lcd"><div class="r"><span>Systolique<br>mmHg</span>${seg(a,h)}</div><div class="r"><span>Diastolique<br>mmHg</span>${seg(b,h)}</div><div class="t"><span>${t}</span>${f?`<span>${f} bpm</span>`:''}</div></div>`;
export const posture = `<svg viewBox="0 0 420 250" role="img" aria-label="Personne assise, dos appuyé, bras posé sur la table, brassard à hauteur du cœur, pieds à plat" style="width:100%;display:block;margin-bottom:12px"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M92 74v150M92 158h78v66" stroke="var(--mut)" stroke-width="7"/><path d="M212 142h150M346 142v82" stroke="var(--mut)" stroke-width="7"/><path d="M125 82v68h76v66h20" stroke="var(--s1)" stroke-width="28"/><path d="M128 88l42 40h74" stroke="var(--soft)" stroke-width="25"/><path d="M128 88l42 40h74" stroke="light-dark(#efb79c,#d99a7c)" stroke-width="17"/><path d="M140 99l17 16" stroke="var(--deep)" stroke-width="28" stroke-linecap="butt"/><path d="M157 107c30-40 80-20 120 6" stroke="var(--ink)" stroke-width="3"/></g><circle cx="128" cy="38" r="23" fill="light-dark(#efb79c,#d99a7c)"/><path d="M105 38a23 23 0 0142-14c-10 8-24 6-30 6-2 6-4 12-6 24z" fill="var(--ink)"/><rect x="272" y="98" width="66" height="42" rx="7" fill="var(--ink)"/><rect x="279" y="105" width="38" height="26" rx="3" fill="#c9d6c3"/><g fill="var(--ink)" font-size="15"><text x="6" y="104">Dos</text><text x="6" y="122">appuyé</text><text x="186" y="58">Brassard à hauteur du cœur</text><text x="236" y="222">Pieds à plat</text></g></svg>`;

