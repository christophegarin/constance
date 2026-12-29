/** Fiche d'urgence : affichage, saisie, et copie facultative sur le téléphone, lisible sans réseau ni mot de passe. */
import { BLOOD, MAX_PEOPLE, emergencyLines, ageAt } from '@constance/shared';
import { $, esc, dt, long } from './ui.js';
import { api, store } from './api.js';
import { isApp, saveFile } from './native.js';
import { doctorToCall, tel } from './care.js';

const read = () => { try { const x = JSON.parse(store.get('fiches')); return Array.isArray(x?.list) ? x : null; } catch { return null; } };
export const localSheets = () => (isApp ? read()?.list ?? [] : []);
export const forgetSheets = () => store.set('fiches', null);

const call = (n, label) => (n ? `<a class="btn" href="tel:${esc(tel(n))}">${label}</a>` : '');
function card(s) {
  const doc = s.doctor;
  return `<article class="sos-card"><header><h2>${esc(s.name)}</h2><p>${s.sex === 'F' ? 'Née' : 'Né'} le ${dt(s.birthDate + 'T12:00', long)}, ${ageAt(s.birthDate)} ans</p></header>
<dl>${emergencyLines(s).filter(([l, v]) => v || l !== 'À savoir').map(([l, v, hot]) => `<div class="${hot ? 'hot' : ''}"><dt>${l}</dt><dd class="${v ? '' : 'mut'}">${v ? esc(v) : 'Non renseigné'}</dd></div>`).join('')}</dl>
<h3>Personnes à prévenir</h3>${s.people.length ? s.people.map((p) => `<div class="who"><span><strong>${esc(p.name)}</strong>${p.link ? `, ${esc(p.link)}` : ''}<br>${esc(p.phone)}</span>${call(p.phone, 'Appeler')}</div>`).join('') : '<p class="mut">Non renseigné</p>'}
${doc ? `<h3>Médecin</h3><div class="who"><span><strong>${esc(doc.name)}</strong><br>${esc(doc.phone)}</span>${call(doc.phone, 'Appeler')}</div>` : ''}
<p class="mut gap">Informations déclarées, mises à jour le ${dt(s.updatedAt, long)}.</p></article>`;
}

export function emergency(c) {
  const E = () => c.S.care[c.S.who]?.emergency ?? null;
  const snap = (p) => { const k = c.S.care[p.id], d = doctorToCall(k?.contacts ?? [], ageAt(p.birthDate) < 18); return k?.emergency && { id: p.id, name: p.name, sex: p.sex, birthDate: p.birthDate, ...k.emergency, doctor: d ? { name: d.name, phone: d.phone } : null }; };
  /** Met à jour la copie du téléphone à chaque chargement, seulement pour le compte qui l'a demandée. */
  const syncSheets = () => {
    const x = isApp && read(); if (!x) return;
    if (x.owner !== c.S.me.email) return forgetSheets();
    store.set('fiches', JSON.stringify({ owner: x.owner, list: c.S.me.profiles.map(snap).filter(Boolean) }));
  };
  const area = (id, label, v, hint) => `<label for="${id}">${label}<textarea id="${id}" rows="3" maxlength="1000" placeholder="${hint}">${esc(v)}</textarea></label>`;
  const form = (e) => `<form data-s="sos"><label for="e-blood">Groupe sanguin<select id="e-blood"><option value="">Je ne sais pas</option>${BLOOD.map((b) => `<option value="${b}" ${b === e?.blood ? 'selected' : ''}>${b.replace('-', '−')}</option>`).join('')}</select></label>
${area('e-all', 'Allergies', e?.allergies, 'Médicaments, aliments, latex, piqûres d’insectes')}${c.check('e-none', 'Aucune allergie connue', e?.noAllergy ? 'checked' : '')}
${area('e-tre', 'Traitements en cours', e?.treatments, 'Nom, dose et fréquence de chaque médicament')}${area('e-con', 'Maladies et antécédents', e?.conditions, 'Diabète, épilepsie, asthme, opérations')}${area('e-dev', 'Dispositifs et implants', e?.devices, 'Pacemaker, valve, pompe à insuline, prothèse')}${area('e-not', 'À savoir', e?.notes, 'Grossesse, langue parlée, surdité, directives anticipées')}
<h2>Personnes à prévenir</h2>${Array.from({ length: MAX_PEOPLE }, (_, i) => { const p = e?.people[i]; return `<fieldset class="g3"><legend class="vh">Personne ${i + 1}</legend><label for="e-n${i}">Nom<input id="e-n${i}" maxlength="100" value="${esc(p?.name)}"></label><label for="e-l${i}">Lien<input id="e-l${i}" maxlength="60" placeholder="Conjoint, parent…" value="${esc(p?.link)}"></label><label for="e-p${i}">Téléphone<input id="e-p${i}" type="tel" maxlength="30" value="${esc(p?.phone)}"></label></fieldset>`; }).join('')}
${c.err}<div class="row"><button class="go">Enregistrer la fiche</button><button type="button" data-a="edit">Annuler</button></div></form>`;

  const VIEWS = {
    urgence() {
      const p = c.P(), s = snap(p), kept = !!read();
      if (c.S.edit?.list === 'urgence') return `<h1 tabindex="-1">Fiche d’urgence</h1><p class="mut">Pour ${esc(p.name)}. Remplissez ce que vous savez, le reste sera indiqué comme non renseigné.</p>${form(E())}`;
      return `<div class="row sp"><div><h1 tabindex="-1">Fiche d’urgence</h1><p class="mut">Ce que les secours doivent savoir sur ${esc(p.name)}</p></div>${s ? '<div class="row"><button data-a="sosedit">Modifier</button><button class="go" data-a="sospdf">Télécharger le PDF</button></div>' : ''}</div>
${s ? card(s) : '<div class="adv none"><p>Allergies, traitements, personnes à prévenir : préparez la fiche tant que tout va bien.</p></div><button class="go gap" data-a="sosedit">Remplir la fiche</button>'}
${!s ? '' : isApp ? `<section>${c.check('e-keep', 'Garder sur ce téléphone', `data-c="keep" ${kept ? 'checked' : ''}`)}<p class="mut">Les fiches de tous vos profils s’ouvriront sans réseau et sans mot de passe, depuis l’écran de connexion de Constance. Toute personne qui a déverrouillé ce téléphone pourra les lire. La copie est effacée si vous quittez votre compte.</p></section>` : '<p class="mut gap">Imprimez le PDF pour votre portefeuille ou votre réfrigérateur. Dans l’application Android, la fiche peut aussi rester lisible sans réseau.</p>'}
${s ? '<p class="mut">Cette fiche ne s’affiche pas sur l’écran verrouillé du téléphone.</p>' : ''}`;
    },
    fiche: () => `<main class="solo"><div class="row sp"><h1 tabindex="-1">Fiche d’urgence</h1><button data-a="go:connexion">Fermer</button></div><p><a class="btn sos" href="tel:15">Appeler le 15</a></p>${localSheets().map(card).join('')}</main>`,
  };
  const ACT = {
    sosedit: () => { c.S.edit = { list: 'urgence' }; c.render(true); },
    sospdf: async () => saveFile(await api('POST', `/profiles/${c.S.who}/emergency/pdf`, undefined, { blob: true }), 'fiche-urgence.pdf'),
  };
  const SUBMIT = {
    async sos() {
      const v = (id) => $(id).value.trim(), people = [];
      for (let i = 0; i < MAX_PEOPLE; i++) { const p = { name: v(`e-n${i}`), link: v(`e-l${i}`), phone: v(`e-p${i}`) }; if (!p.name && !p.phone && !p.link) continue; if (!p.name || !p.phone) c.bad('Indiquez le nom et le téléphone de chaque personne à prévenir.'); people.push(p); }
      if ($('e-none').checked && v('e-all')) c.bad('Vous avez coché « Aucune allergie connue » et noté une allergie. Gardez l’un des deux.');
      const r = await api('PUT', `/profiles/${c.S.who}/emergency`, { blood: v('e-blood'), noAllergy: $('e-none').checked, allergies: v('e-all'), treatments: v('e-tre'), conditions: v('e-con'), devices: v('e-dev'), notes: v('e-not'), people });
      (c.S.care[c.S.who] ??= {}).emergency = r; c.S.edit = null; syncSheets(); c.render(true); c.toast('Fiche enregistrée');
    },
  };
  const keep = (on) => { if (on) { store.set('fiches', JSON.stringify({ owner: c.S.me.email, list: [] })); syncSheets(); if (!localSheets().length) throw new Error('Ce téléphone n’a pas pu enregistrer la fiche.'); } else forgetSheets(); c.toast(on ? 'Fiche gardée sur ce téléphone' : 'Fiche effacée de ce téléphone'); };
  return { VIEWS, ACT, SUBMIT, syncSheets, keep };
}
