/** Prévention, vaccins et praticiens du profil affiché. c : accès à l'état et aux outils de main.js. */
import { PREVENTION, VACCINES, CALENDAR_YEAR, preventionFor, defaultMonths, dueOn, vaccinePlan, ageLabel, isAdult } from '@constance/shared';
import { $, esc, dt, long, isoDay, src } from './ui.js';
import { api } from './api.js';

export const ROLES = { medecin: 'Médecin traitant', dentiste: 'Dentiste', pediatre: 'Pédiatre', gynecologue: 'Gynécologue', sagefemme: 'Sage-femme', cardiologue: 'Cardiologue', ophtalmologue: 'Ophtalmologue', infirmier: 'Infirmier ou infirmière', pharmacie: 'Pharmacie', autre: 'Autre' };
export const EMPTY = { contacts: [], prevention: [], vaccinations: [] };
const day = (d, o = long) => dt(d + 'T12:00', o), tel = (n) => n.replace(/[^\d+]/g, '');
const months = (n) => (n % 12 === 0 ? (n === 12 ? 'Chaque année' : `Tous les ${n / 12} ans`) : n === 1 ? 'Chaque mois' : `Tous les ${n} mois`);

export function care(c) {
  const C = () => c.S.care[c.S.who] ?? EMPTY, { check, err } = c;
  const field = (id, label, v, o = '') => `<label for="${id}">${label}<input id="${id}" value="${esc(v)}" ${o}></label>`;
  const editing = (list, id) => c.S.edit?.list === list && c.S.edit.id === id;
  const foot = (id) => `${err}<div class="row"><button class="go">Enregistrer</button><button type="button" data-a="edit">Annuler</button>${id && c.S.edit.row ? '<button type="button" class="danger" data-a="caredel">Supprimer</button>' : ''}</div>`;

  /* Prévention */
  const prevForm = (k, x) => {
    const m = x?.everyMonths ?? (x ? null : defaultMonths(k, c.P())), opts = [...new Set([1, 3, 4, 6, 12, 18, 24, 36, 60, 120, ...(m ? [m] : [])])].sort((a, b) => a - b);
    return `<form class="panel gap" data-s="prev" data-k="${k}">${k === 'autre' ? field('p-title', 'Nom du rendez-vous', x?.title, 'required maxlength="100"') : ''}<div class="g3">${field('p-last', 'Dernier passage', x?.lastOn, `type="date" max="${isoDay()}"`)}<label for="p-every">Rythme<select id="p-every"><option value="">Pas de rythme fixe</option>${opts.map((n) => `<option value="${n}" ${n === m ? 'selected' : ''}>${months(n)}</option>`).join('')}</select></label>${field('p-app', 'Rendez-vous déjà pris', x?.appointmentOn, 'type="date"')}</div><p class="mut">Si votre praticien vous conseille un autre rythme, choisissez-le ici.</p>${check('p-rem', 'Me le rappeler par une notification Android', (x?.remind ?? true) ? 'checked' : '')}${foot(x?.id)}</form>`;
  };
  const prevRow = (k, x) => {
    const M = PREVENTION[k], due = x && dueOn(x), today = isoDay(), id = x?.id ?? k;
    const tag = !x ? '' : x.appointmentOn >= today ? `<span class="tag ok">Rendez-vous le ${day(x.appointmentOn)}</span>` : due ? `<span class="tag ${due <= today ? 'warn' : ''}">${due <= today ? 'À prévoir maintenant' : `À prévoir avant le ${day(due)}`}</span>` : x.lastOn ? '<span class="tag ok">Fait</span>' : '';
    return `<div class="li"><div><h3>${esc(M?.title ?? x.title)}</h3>${tag}<p class="m0"><small>${x ? `${x.lastOn ? `Dernier passage le ${day(x.lastOn)}. ` : ''}${x.everyMonths ? `${months(x.everyMonths)}.` : ''}` : ''}</small></p>${M ? `<small>${M.why}</small><br>${src(M.sources)}` : ''}</div><div class="row">${x ? `<button data-a="prevdone:${x.id}">Fait aujourd’hui</button>` : ''}<button data-a="edit:prevention:${id}">${x ? 'Modifier' : 'Suivre'}</button></div></div>${editing('prevention', id) ? prevForm(k, x) : ''}`;
  };

  /* Vaccins */
  const vacForm = (x) => `<form class="panel gap" data-s="vac"><h2>${x ? 'Modifier ce vaccin' : 'Noter un vaccin'}</h2><div class="g2"><label for="v-kind">Vaccin contre<select id="v-kind">${Object.entries(VACCINES).map(([k, v]) => `<option value="${k}" ${k === (x?.vaccine ?? c.S.edit.kind) ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>${field('v-on', 'Date', x?.givenOn ?? isoDay(), `type="date" required max="${isoDay()}" min="${c.P().birthDate}"`)}${field('v-prod', 'Nom du produit (facultatif)', x?.product, 'maxlength="100"')}${field('v-lot', 'Numéro de lot (facultatif)', x?.lot, 'maxlength="60"')}</div>${field('v-by', 'Fait par (facultatif)', x?.practitioner, 'maxlength="100"')}${foot(x?.id)}</form>`;

  const conForm = (x) => `<form class="panel gap" data-s="con"><h2>${x ? 'Modifier' : 'Ajouter un praticien'}</h2><div class="g2"><label for="c-role">Rôle<select id="c-role">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${k === (x?.role ?? 'medecin') ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${field('c-name', 'Nom', x?.name, 'required maxlength="100"')}${field('c-phone', 'Téléphone', x?.phone, 'type="tel" maxlength="30"')}${field('c-email', 'E-mail', x?.email, 'type="email" maxlength="254"')}</div>${field('c-addr', 'Adresse', x?.address, 'maxlength="200"')}${foot(x?.id)}</form>`;

  const VIEWS = {
    prevention() {
      const L = C().prevention, by = (k) => L.find((x) => x.kind === k), ks = new Set([...preventionFor(c.P()), ...L.filter((x) => x.kind !== 'autre').map((x) => x.kind)]);
      return `<h1 tabindex="-1">Prévention</h1><p class="mut">Les rendez-vous conseillés à ${esc(c.P().name)}, selon son âge. Votre praticien peut fixer un autre rythme.</p><section>${[...ks].map((k) => prevRow(k, by(k))).join('')}${L.filter((x) => x.kind === 'autre').map((x) => prevRow('autre', x)).join('')}</section>${editing('prevention', 'autre') ? prevForm('autre') : '<button class="gap" data-a="edit:prevention:autre">Ajouter un autre rendez-vous</button>'}`;
    },
    vaccins() {
      const p = c.P(), plan = vaccinePlan(p.birthDate, C().vaccinations, isoDay()), who = p.isSelf ? 'votre' : 'son', group = (s) => plan.filter((x) => x.status === s);
      const row = (x) => `<div class="li"><div><h3>${VACCINES[x.id].name}</h3><small>${x.age ? `Prévu à ${ageLabel(x.age)}${x.status === 'later' ? `, vers ${dt(x.on + 'T12:00', { month: 'long', year: 'numeric' })}` : ''}. ` : ''}${VACCINES[x.id].note ?? ''}</small></div>${x.status === 'check' ? `<button data-a="edit:vaccinations:new:${x.id}">Noter la date</button>` : ''}</div>`;
      const soon = group('later').sort((a, b) => (a.on < b.on ? -1 : 1)).slice(0, 5), todo = group('check');
      return `<div class="row sp"><div><h1 tabindex="-1">Vaccins</h1><p class="mut">Carnet de ${esc(p.name)}</p></div><button class="go" data-a="edit:vaccinations:new">Noter un vaccin</button></div>${editing('vaccinations', 'new') ? vacForm() : ''}
<div class="two"><div><section class="m0"><h2>Vaccins faits</h2>${C().vaccinations.map((x) => `<div class="li"><div><h3>${VACCINES[x.vaccine].name}</h3><small>Le ${day(x.givenOn)}${x.product ? `, ${esc(x.product)}` : ''}${x.lot ? `, lot ${esc(x.lot)}` : ''}${x.practitioner ? `, par ${esc(x.practitioner)}` : ''}</small></div><button data-a="edit:vaccinations:${x.id}">Modifier</button></div>${editing('vaccinations', x.id) ? vacForm(x) : ''}`).join('') || '<p class="mut">Recopiez ici les vaccins de votre carnet de santé.</p>'}</section></div>
<div><section class="m0"><h2>À vérifier à ${who} âge</h2>${todo.length ? `<p class="mut">Rien n’est noté pour ces vaccins du calendrier ${CALENDAR_YEAR}. Ils ont peut-être été faits : vérifiez avec un médecin, un pharmacien ou une sage-femme, qui peut aussi prévoir un rattrapage.</p>` : ''}${todo.map(row).join('') || '<p>Aucun vaccin du calendrier général n’attend une date à cet âge.</p>'}${isAdult(p) ? '<p class="mut gap">Les vaccins de l’enfance, comme la rougeole ou l’hépatite B, ne sont pas listés ici. Demandez à un professionnel s’il vous en manque.</p>' : ''}</section>${soon.length ? `<section><h2>À venir</h2>${soon.map(row).join('')}</section>` : ''}${check('vrem', 'Me prévenir des prochains vaccins par une notification Android', `data-c="vrem" ${c.reminder('vaccins').enabled ? 'checked' : ''}`)}<p class="mut gap">Calendrier de la population générale. Grossesse, maladie chronique, voyage ou métier exposé : d’autres vaccins peuvent être conseillés.</p>${src(['spfVaccins', 'spVaccins'])}</div></div>`;
    },
    praticiens: () => `<div class="row sp"><div><h1 tabindex="-1">Praticiens</h1><p class="mut">Les coordonnées utiles pour ${esc(c.P().name)}</p></div><button class="go" data-a="edit:contacts:new">Ajouter un praticien</button></div>${editing('contacts', 'new') ? conForm() : ''}<section>${C().contacts.map((x) => `<div class="li"><div><h3>${esc(x.name)}</h3><small>${ROLES[x.role]}${x.address ? `<br>${esc(x.address)}` : ''}</small><div class="row links">${x.phone ? `<a href="tel:${esc(tel(x.phone))}">${esc(x.phone)}</a>` : ''}${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : ''}</div></div><button data-a="edit:contacts:${x.id}">Modifier</button></div>${editing('contacts', x.id) ? conForm(x) : ''}`).join('') || '<div class="adv none"><p>Ajoutez votre médecin traitant : en cas de valeur inhabituelle, Constance vous proposera de l’appeler directement.</p></div>'}</section>`,
  };

  const reload = async () => { c.S.care[c.S.who] = await api('GET', `/profiles/${c.S.who}/care`); c.S.edit = null; c.sync(); };
  const save = async (list, body) => { const id = c.S.edit.row; await api(id ? 'PUT' : 'POST', `/profiles/${c.S.who}/${list}${id ? `/${id}` : ''}`, body); await reload(); c.render(); c.toast('Enregistré'); };
  const strip = ({ id, ...x }) => x;
  const ACT = {
    edit: (x = '') => {
      const [list, id, kind] = x.split(':'); c.S.edit = list ? { list, id, kind, row: C()[list].find((r) => r.id === id)?.id ?? null } : null; c.render();
      if (list) { const f = document.querySelector('form.panel[data-s=prev],form.panel[data-s=vac],form.panel[data-s=con]'); f?.scrollIntoView({ block: 'nearest' }); f?.querySelector('input,select')?.focus({ preventScroll: true }); }
    },
    caredel: async () => { const { list, row } = c.S.edit; if ((await c.confirmBox('Supprimer cette ligne ?', 'Elle sera effacée définitivement.', 'Supprimer', { danger: 1 })) === null) return; await api('DELETE', `/profiles/${c.S.who}/${list}/${row}`); await reload(); c.render(); c.toast('Supprimé'); },
    prevdone: async (id) => { const x = C().prevention.find((r) => r.id === id); await api('PUT', `/profiles/${c.S.who}/prevention/${id}`, { ...strip(x), lastOn: isoDay(), appointmentOn: null }); await reload(); c.render(); c.toast('Passage noté'); },
  };
  const SUBMIT = {
    async prev(f) {
      const k = f.dataset.k, remind = $('p-rem').checked; if (remind) await c.allowNotifications();
      await save('prevention', { kind: k, title: k === 'autre' ? $('p-title').value : PREVENTION[k].title, lastOn: $('p-last').value || null, everyMonths: Number($('p-every').value) || null, appointmentOn: $('p-app').value || null, remind });
    },
    vac: () => save('vaccinations', { vaccine: $('v-kind').value, givenOn: $('v-on').value, product: $('v-prod').value, lot: $('v-lot').value, practitioner: $('v-by').value }),
    con: () => save('contacts', { role: $('c-role').value, name: $('c-name').value, phone: $('c-phone').value, email: $('c-email').value.trim(), address: $('c-addr').value }),
  };
  return { VIEWS, ACT, SUBMIT };
}
/** Praticien à appeler pour un profil : pédiatre ou médecin traitant, avec un téléphone. */
export const doctorToCall = (contacts, child) => (child ? ['pediatre', 'medecin'] : ['medecin']).map((r) => contacts.find((x) => x.role === r && x.phone)).find(Boolean);
export { tel };
