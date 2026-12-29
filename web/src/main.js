import '@fontsource/atkinson-hyperlegible-next/latin-400.css';
import '@fontsource/atkinson-hyperlegible-next/latin-500.css';
import '@fontsource/atkinson-hyperlegible-next/latin-600.css';
import '@fontsource/atkinson-hyperlegible-next/latin-700.css';
import './style.css';
import qrcode from 'qrcode-generator';
import { METRICS, REMINDERS, FREQS, SERIES_FREQS, seriesStarts, currentSeries, kindsFor, evaluate, format, isAdult, ageAt, bpSeries, URGENCE } from '@constance/shared';
import { $, esc, dt, hm, long, isoDay, num, src, advice, LEVELS, lcd, posture } from './ui.js';
import { chart, table, resetCharts, observeCharts } from './charts.js';
import { api, getServer, setServer, setToken, store } from './api.js';
import { isApp, saveFile, askNotifications, syncNotifications, notifyAlert, onNotificationTap, onBack } from './native.js';
import { care, doctorToCall, tel, ROLES, EMPTY } from './care.js';
import { admin } from './admin.js';

const app = $('app'), DAY = 864e5, WAIT = 60e3;
/** S : état de l'application. F : saisies en cours (jamais les mots de passe). */
let S, F = {};
const reset = () => { S = { view: S?.view ?? 'connexion', me: null, who: null, data: [], reminders: [], shares: [], kind: 'ta', chart: 'ta', days: 90, readings: [], waitUntil: 0, result: null, step: 1, series: false, share: null, care: {}, edit: null, target: false, ticket: null, mfa: null, logins: null, admin: { stats: null, list: null, q: '', open: null, logins: null, log: null }, config: S?.config ?? { signupOpen: false, operator: {} } }; };
reset();

const P = () => S.me.profiles.find((p) => p.id === S.who), adult = () => isAdult(P()), kinds = () => kindsFor(P());
const heights = () => S.data.filter((m) => m.kind === 'taille'), last = (k) => S.data.findLast((m) => m.kind === k);
const ev = (m) => evaluate(m, P(), heights());
const localDay = (t) => ({ day: isoDay(t), hour: new Date(t).getHours() });
const isoAgo = (n) => isoDay(new Date(Date.now() - n * DAY)), localInput = (t = new Date()) => `${isoDay(t)}T${hm(t)}`;
const reminder = (k) => S.reminders.find((r) => r.profileId === S.who && r.kind === k) ?? { enabled: false, schedule: { ...REMINDERS[k].def, start: isoDay() } };

const inp = (id, label, o = '') => `<label for="${id}">${label}<input id="${id}" value="${esc(F[id])}" ${o}></label>`;
const pw = (id, label, o = '') => `<label for="${id}">${label}<input id="${id}" type="password" required ${o}></label>`;
const err = '<p class="err" id="err" role="alert"></p>';
const check = (id, label, o = '') => `<label class="chk"><input type="checkbox" id="${id}" ${o}><span>${label}</span></label>`;
const sexSelect = (id, v, kid) => `<label for="${id}">Sexe<select id="${id}"><option value="F">${kid ? 'Fille' : 'Femme'}</option><option value="M" ${v === 'M' ? 'selected' : ''}>${kid ? 'Garçon' : 'Homme'}</option></select></label>`;

/* ---------- Écrans ---------- */
const ICONS = { accueil: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', mesurer: 'M12 5v14M5 12h14', suivi: 'M3 3v18h18M7 15l4-5 4 3 5-7', rappels: 'M6 16V10a6 6 0 0112 0v6l2 2H4zM10 21h4', partager: 'M12 15V3M8 7l4-4 4 4M5 12v9h14v-9', prevention: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4', vaccins: 'M18 2l4 4M20 4l-3 3M9 6l9 9-6 6H6l-3 0 0-3v-3zM12 9l-3 3M15 12l-3 3', praticiens: 'M5 3v6a4 4 0 008 0V3M9 13v3a5 5 0 0010 0v-3M19 13a2 2 0 100-4 2 2 0 000 4', admin: 'M4 20V10M10 20V4M16 20v-7M22 20H2', comptes: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M17 11a3 3 0 100-6M18 14c3 .5 4 3 4 6', journal: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4', reglages: 'M10.4 5.0L10.6 2.3L13.4 2.3L13.6 5.0L15.8 5.9L17.8 4.1L19.9 6.2L18.1 8.2L19.0 10.4L21.7 10.6L21.7 13.4L19.0 13.6L18.1 15.8L19.9 17.8L17.8 19.9L15.8 18.1L13.6 19.0L13.4 21.7L10.6 21.7L10.4 19.0L8.2 18.1L6.2 19.9L4.1 17.8L5.9 15.8L5.0 13.6L2.3 13.4L2.3 10.6L5.0 10.4L5.9 8.2L4.1 6.2L6.2 4.1L8.2 5.9zM12 15a3 3 0 100-6 3 3 0 000 6z', compte: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.500-7 8-7s8 3 8 7' };
const NAV = [['accueil', 'Accueil'], ['suivi', 'Suivi'], ['mesurer', 'Mesurer'], ['rappels', 'Rappels', 1], ['partager', 'Partager'], ['prevention', 'Prévention', 1], ['vaccins', 'Vaccins', 1], ['praticiens', 'Praticiens']]; // 1 : absent de la barre du téléphone
const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
const ADMIN_NAV = [['admin', 'Statistiques'], ['comptes', 'Comptes'], ['journal', 'Journal']];
const isAdmin = () => S.me?.role === 'admin', navOf = () => (isAdmin() ? ADMIN_NAV : NAV);
const PUBLIC = ['code', 'profil', 'connexion', 'inscription', 'confirmer', 'oubli', 'motdepasse', 'confidentialite'];
const door = (text, form, a = 131, b = 83) => `<div class="log"><div class="pic"><div class="dev">${lcd(a, b, 70, 'Moyenne des 3 prises')}<div class="b"><i></i></div></div><p>${text}</p></div><div>${form}<p class="foot"><a href="#confidentialite">Confidentialité</a></p></div></div>`;
const server = () => (isApp ? `<label for="srv">Adresse du serveur<input id="srv" value="${esc(F.srv ?? getServer())}" placeholder="constance.exemple.fr" autocapitalize="off" autocorrect="off" inputmode="url" required></label>` : '');

const CONSENT = () => check('c1', 'J’accepte que mes données de santé soient enregistrées pour assurer mon suivi. Je peux retirer cet accord et tout supprimer à tout moment.', 'required') + check('c2', 'J’ai compris que l’application ne pose pas de diagnostic et ne remplace pas un médecin.', 'required');

const VIEWS = {
  connexion: () => door('Vos mesures, leur moyenne et leur évolution, prêtes pour votre médecin.', `<form data-s="login"><h1 tabindex="-1">Constance</h1><p class="mut">Connectez-vous à votre carnet de santé.</p>${server()}${inp('mail', 'Adresse e-mail', 'type="email" autocomplete="username" required')}${pw('pw', 'Mot de passe', 'autocomplete="current-password"')}${err}<button class="go wide">Se connecter</button><p class="ctr"><a href="#oubli">Mot de passe oublié</a></p>${S.config.signupOpen ? '<p>Pas encore de compte ?</p><button type="button" class="wide" data-a="go:inscription">Créer un compte</button>' : ''}</form>`),
  code: () => door('Une deuxième clé protège votre carnet.', `<form data-s="code"><h1 tabindex="-1">Code de vérification</h1><p class="mut">Ouvrez votre application d’authentification et recopiez le code à 6 chiffres. Sans votre téléphone, utilisez un code de secours.</p>${inp('otp', 'Code', 'required autocomplete="one-time-code" autocapitalize="off" minlength="6" maxlength="24"')}${err}<div class="row"><button type="button" data-a="go:connexion">Retour</button><button class="go">Continuer</button></div></form>`),
  profil: () => door('Le sexe, l’âge et la taille servent à calculer l’IMC et à choisir les bons repères.', `<form data-s="profile"><h1 tabindex="-1">Bienvenue</h1><p class="mut">Complétez votre profil pour ouvrir votre carnet.</p>${inp('nn', 'Prénom et nom', 'required maxlength="80" autocomplete="name"')}<div class="g2">${sexSelect('nsx', F.nsx)}${inp('ncm', 'Taille (cm)', 'inputmode="decimal" required')}</div>${inp('nb', 'Date de naissance', `type="date" required min="1900-01-01" max="${isoDay()}"`)}${CONSENT()}${err}<div class="row"><button type="button" data-a="logout">Quitter</button><button class="go">Ouvrir mon carnet</button></div></form>`),
  inscription: () => door('Le sexe, l’âge et la taille servent à calculer l’IMC et à choisir les bons repères.', S.step === 4
    ? `<div class="box"><h1 tabindex="-1">Consultez vos e-mails</h1><p>Un lien de confirmation part vers <strong>${esc(F.nmail)}</strong>. Ouvrez-le pour activer votre compte, puis connectez-vous.</p><p class="mut">Rien reçu ? Regardez dans les courriers indésirables.</p><button class="go" data-a="go:connexion">Aller à la connexion</button></div>`
    : `<form data-s="signup"><h1 tabindex="-1">Créer un compte</h1><p class="mut">Étape ${S.step} sur 3</p>${S.step === 1 ? `${server()}${inp('nmail', 'Adresse e-mail', 'type="email" autocomplete="username" required')}` : S.step === 2 ? `${inp('nn', 'Prénom et nom', 'required maxlength="80" autocomplete="name"')}<div class="g2">${sexSelect('nsx', F.nsx)}${inp('ncm', 'Taille (cm)', 'inputmode="decimal" required')}</div>${inp('nb', 'Date de naissance', `type="date" required min="1900-01-01" max="${isoDay()}"`)}` : `${pw('npw', 'Mot de passe', 'minlength="12" autocomplete="new-password"')}<p class="mut">12 caractères au minimum. Une phrase de plusieurs mots convient très bien.</p>${CONSENT()}`}${err}<div class="row"><button type="button" data-a="back">Retour</button><button class="go">${S.step === 3 ? 'Créer mon compte' : 'Continuer'}</button></div></form>`, 128, 82),
  confirmer: () => door('Une dernière étape avant votre première mesure.', `<form data-s="verify"><h1 tabindex="-1">Confirmer mon adresse</h1><p>Appuyez sur le bouton pour activer votre compte.</p>${err}<button class="go wide">Confirmer mon adresse</button></form>`),
  oubli: () => door('Vos mesures restent à l’abri pendant le changement de mot de passe.', `<form data-s="forgot"><h1 tabindex="-1">Mot de passe oublié</h1><p class="mut">Vous recevrez un lien pour en choisir un nouveau.</p>${server()}${inp('mail', 'Adresse e-mail', 'type="email" autocomplete="username" required')}${err}<div class="row"><button type="button" data-a="go:connexion">Retour</button><button class="go">Envoyer le lien</button></div></form>`),
  motdepasse: () => door('Tous vos appareils seront déconnectés.', `<form data-s="reset"><h1 tabindex="-1">Nouveau mot de passe</h1>${pw('rpw', 'Mot de passe (12 caractères au minimum)', 'minlength="12" autocomplete="new-password"')}${err}<button class="go wide">Enregistrer</button></form>`),
  confidentialite: () => { const o = S.config.operator; return `<div class="doc"><h1 tabindex="-1">Confidentialité</h1><p>Vos données servent uniquement à votre suivi. Elles ne sont ni vendues, ni utilisées pour de la publicité, et l’application ne contient aucun outil de mesure d’audience.</p>
<h2>Responsable</h2><p>${esc(o.name) || 'La personne qui administre ce serveur.'}${o.contact ? `<br>Contact : ${esc(o.contact)}` : ''}${o.hosting ? `<br>Hébergement : ${esc(o.hosting)}` : ''}</p>
<h2>Données enregistrées</h2><ul><li>Votre adresse e-mail et une empreinte de votre mot de passe.</li><li>Pour chaque profil : nom, sexe, date de naissance, taille, mesures, rappels, rendez-vous de prévention, vaccins et coordonnées de praticiens.</li><li>Vos connexions : date, adresse IP et type d’appareil, pendant 6 mois, pour la sécurité du compte.</li><li>L’adresse e-mail de votre médecin et la liste de vos envois, sans les valeurs, pendant un an.</li></ul>
<h2>Base légale</h2><p>Votre consentement, donné à l’inscription. Pour un enfant de moins de 15 ans, il est donné avec le titulaire de l’autorité parentale.</p>
<h2>Envoi au médecin</h2><p>Le PDF part par e-mail, uniquement à votre demande, avec les seules constantes que vous cochez. Un e-mail n’est pas chiffré de bout en bout : vérifiez bien l’adresse.</p>
<h2>Ce que voit l’administrateur</h2><p>Votre adresse e-mail, l’état de votre compte et vos connexions, plus des totaux anonymes pour tout le site. L’interface d’administration ne donne accès ni à votre profil, ni à vos mesures. Comme pour tout service en ligne, la personne qui gère le serveur a techniquement accès à la base de données.</p>
<h2>Vos droits</h2><p>Depuis « Mon compte », vous pouvez voir vos connexions, télécharger toutes vos données ou supprimer votre compte. La suppression est immédiate dans l’application. Vous pouvez aussi saisir la CNIL.</p><button data-a="home">Retour</button></div>`; },

  accueil() {
    const p = P(), rt = reminder('ta'), r = rt.schedule, first = adult() ? currentSeries(p.bpSeriesStart, rt) : null, s = bpSeries(first, S.data, localDay), elapsed = first ? Math.round((Date.parse(isoDay()) - Date.parse(first)) / DAY) : 9;
    const now = elapsed * 2 + (new Date().getHours() >= 14 ? 1 : 0), over = s && (s.count === 6 || elapsed > 2), shown = s && elapsed < 14;
    const status = !shown ? '' : over ? `${s.count * 3} mesures faites sur 18. ${s.count === 6 ? 'Le relevé est prêt pour votre médecin.' : 'La série est incomplète : vous pouvez en relancer une.'}` : elapsed < 0 ? `La série commence le ${dt(first + 'T12:00', { weekday: 'long', day: 'numeric', month: 'long' })}.` : `${s.count * 3} mesures faites sur 18. ${s.slots[now] ? 'C’est fait pour cette demi-journée.' : now % 2 ? 'À faire ce soir, avant le coucher.' : 'À faire ce matin, avant le petit-déjeuner et les médicaments.'}`;
    const hero = !adult() ? '' : shown ? `<div class="hero"><div><h2>${over ? 'Série de 3 jours terminée' : 'Votre série de tension sur 3 jours'}</h2><p>${status}</p><div class="ser"><span></span><span>Matin</span><span>Soir</span>${[0, 1, 2].map((d) => `<span>Jour ${d + 1}</span>${[0, 1].map((m) => { const i = d * 2 + m, ok = !!s.slots[i]; return `<div class="${!over && i === now && !ok ? 'nx' : ''}" role="img" aria-label="${ok ? 'fait' : i < now ? 'manqué' : 'à faire'}">${`<i class="${ok ? 'on' : ''}"></i>`.repeat(3)}</div>`; }).join('')}`).join('')}</div><div class="row">${over ? `<button class="go" data-a="share">Partager avec mon médecin</button><button class="ghost" data-a="series">Nouvelle série</button>` : '<button class="go" data-a="mes:ta">Prendre ma tension</button>'}</div></div>${s.mean ? `<div>${lcd(s.mean.value, s.mean.value2, 0, over ? 'Moyenne de la série' : 'Moyenne provisoire')}</div>` : `<div>${lcd('---', '--', 0, 'En attente de la première prise')}</div>`}</div>`
      : `<div class="hero"><div><h2>Une consultation approche ?</h2><p>Mesurez votre tension 3 jours de suite, 3 fois le matin et 3 fois le soir. Votre médecin aura une moyenne fiable.</p><div class="row"><button class="go" data-a="series">Lancer une série</button><button class="ghost" data-a="mes:ta">Mesure isolée</button></div></div><div>${last('ta') ? lcd(last('ta').value, last('ta').value2, 0, `Dernière moyenne, ${dt(last('ta').measuredAt)}`) : lcd('---', '--', 0, 'Aucune mesure')}</div></div>`;
    return `<h1 tabindex="-1">${p.isSelf ? 'Bonjour' : 'Carnet de'} ${esc(p.name.split(' ')[0])}</h1><p class="mut">${dt(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}, ${ageAt(p.birthDate)} ans</p>
<div class="quick">${['prevention', 'vaccins'].map((k) => `<a href="#${k}" class="btn">${icon(k)}${NAV.find((n) => n[0] === k)[1]}</a>`).join('')}</div>
${S.series ? `<form class="panel gap" data-s="series"><h2>Lancer une série de 3 jours</h2>${src(['hasTA', 'cnamTA'])}<div class="g3"><label for="sd">Premier jour<input id="sd" type="date" min="${isoDay()}" value="${new Date().getHours() < 9 ? isoDay() : isoDay(new Date(Date.now() + DAY))}" required></label><label for="sm">Matin<input id="sm" type="time" value="${r.morning}" required></label><label for="se">Soir<input id="se" type="time" min="14:00" value="${r.evening}" required></label></div><p class="mut">${isApp ? 'Votre téléphone vous préviendra aux six rendez-vous.' : 'Les notifications arrivent sur l’application Android.'}</p>${err}<div class="row"><button class="go">Lancer la série</button><button type="button" data-a="noseries">Annuler</button></div></form>` : hero}
<section><h2>Dernières mesures</h2><div class="tiles">${kinds().map((k) => { const m = last(k); if (!m) return `<button class="tile" data-a="mes:${k}">${METRICS[k].name}<strong>Aucune</strong><small>Ajouter une mesure</small></button>`; const e = ev(m); return `<button class="tile" data-a="sui:${k}">${METRICS[k].name}<strong>${format(k, m.value, m.value2)} <small>${METRICS[k].unit}</small></strong><span class="tag ${e.level}">${LEVELS[e.level]}</span><br><small>${dt(m.measuredAt)} à ${hm(m.measuredAt)}</small></button>`; }).join('')}</div></section>
${adult() && last('ta') ? `<section><h2>Tension sur 3 mois</h2>${chart('ta', p, S.data, 90)}</section>` : last('taille') ? `<section><h2>Croissance</h2>${chart('taille', p, S.data, 1e5)}</section>` : ''}`;
  },

  mesurer() {
    const k = kinds().includes(S.kind) ? S.kind : kinds()[0], m = METRICS[k], n = S.readings.length; S.kind = k; let body;
    if (S.result) {
      const [x, f] = S.result;
      body = `<div class="two"><div>${k === 'ta' ? lcd(x.value, x.value2, f?.value, 'Moyenne des 3 prises', 64) : `<p class="tm">${format(k, x.value)} <small>${m.unit}</small></p>`}<p class="mut gap">Enregistré le ${dt(x.measuredAt)} à ${hm(x.measuredAt)}</p>${k === 'ta' ? `<table><tr><th>Prise</th><th>Tension</th><th>Pouls</th></tr>${x.readings.map((r, i) => `<tr><td>${i + 1}</td><td>${r[0]}/${r[1]}</td><td>${r[2] ?? 'non saisi'}</td></tr>`).join('')}</table>` : ''}</div><div>${advice(ev(x))}<div class="row"><button class="go" data-a="sui:${k}">Voir l’évolution</button><button data-a="share">Partager avec mon médecin</button><button data-a="mes:${k}">Nouvelle mesure</button></div></div></div>`;
    } else {
      const when = `<details class="when"><summary>Mesure prise plus tôt ?</summary>${`<label for="when">Date et heure<input id="when" type="datetime-local" max="${localInput()}" value="${esc(F.when)}"></label>`}</details>`;
      const form = k !== 'ta' ? `<form data-s="one"><h2>${m.name}</h2>${inp('one', `Valeur (${m.unit})`, 'inputmode="decimal" autocomplete="off" required')}${when}${err}<button class="go">Enregistrer</button></form>`
        : `<div><div class="pr">${[0, 1, 2].map((i) => `<span class="${i === n ? 'cur' : ''}">Prise ${i + 1}<b>${S.readings[i] ? `${S.readings[i][0]}/${S.readings[i][1]}` : i === n ? 'en cours' : 'à venir'}</b></span>`).join('')}</div>${S.waitUntil ? `<h2>Patientez avant la prise ${n + 1}</h2><p>Restez assis, sans parler. Laissez au moins une minute entre deux mesures.</p><p class="tm" id="tm" role="timer">1:00</p><button data-a="skip">Passer l’attente</button>` : `<form data-s="bp"><h2>Prise ${Math.min(n + 1, 3)} sur 3</h2><div class="g2">${inp('sys', 'Systolique (le plus grand)', 'inputmode="numeric" autocomplete="off" required placeholder="mmHg"')}${inp('dia', 'Diastolique (le plus petit)', 'inputmode="numeric" autocomplete="off" required placeholder="mmHg"')}</div>${inp('pul', 'Pouls affiché (facultatif)', 'inputmode="numeric" autocomplete="off" placeholder="bpm"')}${n === 2 ? when : ''}${err}<button class="go">${n === 2 ? 'Calculer la moyenne et enregistrer' : `Valider la prise ${n + 1}`}</button></form>`}</div>`;
      body = `<div class="two">${form}${m.tips.length ? `<aside class="panel"><h2>Avant de mesurer</h2>${k === 'ta' ? posture : ''}<ul>${m.tips.map((t) => `<li>${t}</li>`).join('')}</ul>${src(m.tipSources)}</aside>` : ''}</div>`;
    }
    return `<h1 tabindex="-1">Ajouter une mesure</h1><p class="mut">Pour ${esc(P().name)}</p><div class="chips">${kinds().map((x) => `<button data-a="mes:${x}" aria-pressed="${x === k}">${METRICS[x].short}</button>`).join('')}</div>${body}`;
  },

  suivi() {
    const goal = (p) => (!isAdult(p) ? '' : S.target ? `<form class="panel gap" data-s="target"><h2>Objectif fixé par votre médecin</h2><div class="g2"><label for="gs">Systolique<input id="gs" inputmode="numeric" value="${p.bpTarget?.sys ?? ''}" placeholder="mmHg" required></label><label for="gd">Diastolique<input id="gd" inputmode="numeric" value="${p.bpTarget?.dia ?? ''}" placeholder="mmHg" required></label></div><p class="mut">Les alertes à partir de 180/110 restent actives, quel que soit l’objectif.</p>${err}<div class="row"><button class="go">Enregistrer l’objectif</button><button type="button" data-a="notarget">Annuler</button></div></form>` : `<div class="row gap"><span>${p.bpTarget ? `Objectif personnel : <strong>${p.bpTarget.sys}/${p.bpTarget.dia}</strong>` : 'Repère : <strong>135/85</strong>'}</span><button data-a="target">${p.bpTarget ? 'Modifier l’objectif' : 'Définir un objectif personnel'}</button>${p.bpTarget ? '<button data-a="cleartarget">Revenir à 135/85</button>' : ''}</div>`);
    const ks = kinds().flatMap((k) => (k === 'poids' ? ['poids', 'imc'] : [k])), k = ks.includes(S.chart) ? S.chart : ks[0], b = k === 'imc' ? 'poids' : k, m = last(b);
    return `<div class="row sp"><div><h1 tabindex="-1">Suivi</h1><p class="mut">${esc(P().name)}</p></div>${S.data.length ? `<button class="go" data-a="share">Partager avec mon médecin</button>` : ''}</div><div class="chips">${ks.map((y) => `<button data-a="sui:${y}" aria-pressed="${y === k}">${y === 'imc' ? 'IMC' : METRICS[y].short}</button>`).join('')}</div><div class="row sp"><h2 class="m0">${k === 'imc' ? 'Indice de masse corporelle' : METRICS[k].name}</h2><div class="row per">${[[30, '30 jours'], [90, '3 mois'], [365, '1 an'], [1e5, 'Tout']].map(([d, l]) => `<button data-a="per:${d}" aria-pressed="${S.days === d}">${l}</button>`).join('')}</div></div>${m ? chart(k, P(), S.data, S.days) + (k === 'ta' ? goal(P()) : '') + advice(ev(m)) + table(k, P(), S.data, S.days) : `<div class="adv none"><p>Aucune mesure pour le moment.</p><button class="go" data-a="mes:${b}">Ajouter une mesure</button></div>`}`;
  },

  rappels() {
    const ks = kinds().filter((k) => REMINDERS[k] && !(k === 'poids' && !adult()) && !(k === 'ta' && !adult()));
    return `<h1 tabindex="-1">Rappels</h1><p class="mut">Pour ${esc(P().name)}. Chaque rythme indique sa source officielle, ou précise qu’il n’en a pas.</p>${isApp ? '' : '<div class="adv none"><p>Les notifications s’affichent dans l’application Android. Les réglages faits ici s’y appliquent à la prochaine ouverture.</p></div>'}<div>${ks.map((k) => {
      const R = REMINDERS[k], r = reminder(k), s = r.schedule, next = k === 'ta' && r.enabled ? seriesStarts(s, new Date(), 1, 0)[0] : null;
      return `<form class="li rem" data-s="rem" data-k="${k}"><div><h3>${R.title}</h3><small>${R.why}</small><br>${src(R.sources)}<div class="g3 gap">${k === 'ta' ? `<label for="f-${k}">Une série<select id="f-${k}">${Object.entries(SERIES_FREQS).map(([f, l]) => `<option value="${f}" ${f === s.freq ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label for="d-${k}">À partir du<input id="d-${k}" type="date" value="${s.start}" required></label><label for="t1-${k}">Matin<input id="t1-${k}" type="time" value="${s.morning}" required></label><label for="t2-${k}">Soir<input id="t2-${k}" type="time" min="14:00" value="${s.evening}" required></label>` : `<label for="f-${k}">Rythme<select id="f-${k}">${Object.entries(FREQS).map(([f, l]) => `<option value="${f}" ${f === s.freq ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label for="d-${k}">À partir du<input id="d-${k}" type="date" value="${s.start}" required></label><label for="t-${k}">Heure<input id="t-${k}" type="time" value="${s.time}" required></label>`}</div>${k === 'ta' ? `<small>${next ? `Prochaine série : ${dt(next + 'T12:00', long)}. ` : ''}Vous pouvez aussi lancer une série depuis l’accueil : le rythme repart alors de cette date.</small>` : ''}</div><div class="act">${check(`on-${k}`, 'Actif', r.enabled ? 'checked' : '')}<button>Enregistrer</button></div></form>`; }).join('')}</div>`;
  },

  partager() {
    const s = S.share ??= { kinds: [], from: isoAgo(90), to: isoDay() }, have = kinds().filter((k) => last(k));
    if (!have.length) return `<h1 tabindex="-1">Partager avec mon médecin</h1><div class="adv none"><p>Ajoutez une première mesure pour préparer un relevé.</p><button class="go" data-a="go:mesurer">Ajouter une mesure</button></div>`;
    const n = S.data.filter((m) => s.kinds.includes(m.kind) && isoDay(m.measuredAt) >= s.from && isoDay(m.measuredAt) <= s.to).length;
    return `<h1 tabindex="-1">Partager avec mon médecin</h1><p class="mut">Seules les constantes cochées figurent dans le relevé de ${esc(P().name)}.</p><div class="two"><form data-s="share"><h3>Constantes à partager</h3>${have.map((k) => check(`h-${k}`, METRICS[k].name, `data-c="kind:${k}" ${s.kinds.includes(k) ? 'checked' : ''}`)).join('')}<h3 class="gap">Période</h3><div class="chips tight">${[[30, '30 jours'], [90, '3 mois'], [365, '1 an']].map(([d, l]) => `<button type="button" data-a="span:${d}" aria-pressed="${s.from === isoAgo(d) && s.to === isoDay()}">${l}</button>`).join('')}</div><div class="g2"><label for="from">Du<input id="from" type="date" data-c="from" value="${s.from}" max="${isoDay()}" required></label><label for="to">Au<input id="to" type="date" data-c="to" value="${s.to}" max="${isoDay()}" required></label></div><p class="mut">${n ? `${n} mesure${n > 1 ? 's' : ''} dans ce relevé.` : s.kinds.length ? 'Aucune mesure ne correspond à ce choix.' : 'Cochez au moins une constante.'}</p>${contacts().some((x) => x.email) ? `<h3>Destinataire</h3><div class="chips tight">${contacts().filter((x) => x.email).map((x) => `<button type="button" data-a="todoc:${x.id}" aria-pressed="${F.doc === x.email}">${esc(x.name)}, ${ROLES[x.role].toLowerCase()}</button>`).join('')}</div>` : ''}${inp('doc', 'E-mail du médecin', 'type="email" required autocomplete="off" placeholder="dr.martin@exemple.fr"')}<label for="msg">Message (facultatif)<textarea id="msg" rows="3" maxlength="1000">${esc(F.msg)}</textarea></label>${check('copy', 'M’envoyer une copie')}${err}<button class="go wide" ${n ? '' : 'disabled'}>Envoyer le PDF au médecin</button></form>
<aside><div class="panel"><h2>Garder un fichier</h2><p>Même choix de constantes et de période.</p><div class="row"><button data-a="file:pdf" ${n ? '' : 'disabled'}>Télécharger le PDF</button><button data-a="file:csv" ${n ? '' : 'disabled'}>Télécharger le CSV</button></div></div><section><h2>Envois précédents</h2>${S.shares.length ? S.shares.map((x) => `<div class="li"><div><h3>${esc(x.recipient)}</h3><small>${esc(x.name ?? 'Profil supprimé')}, le ${dt(x.sentAt, long)}<br>${x.kinds.map((k) => METRICS[k]?.name ?? k).join(', ')}, du ${dt(x.from + 'T12:00')} au ${dt(x.to + 'T12:00', long)}</small></div></div>`).join('') : '<p class="mut">Aucun envoi pour le moment.</p>'}</section></aside></div>`;
  },

  compte: () => {
    const p = S.me.profiles[0], a = isAdmin();
    return `<div class="row sp"><div><h1 tabindex="-1">Mon compte</h1><p class="mut brk">${esc(S.me.email)}${a ? ', administrateur' : ''}</p></div><button data-a="logout" class="m-only">Quitter</button></div>${a && !S.me.mfa ? '<div class="adv warn"><p>Activez la double authentification pour ouvrir l’administration.</p></div>' : ''}
<div class="two"><div>${mfaPanel()}<section>${pwForm()}</section></div><div><h2>Dernières connexions</h2><div id="logins">${loginList()}</div></div></div>
${a ? '' : `${family()}<section class="two"><form data-s="self"><h2>Mon profil</h2><label for="pn">Prénom et nom<input id="pn" value="${esc(p.name)}" maxlength="80" required></label><div class="g2">${sexSelect('ps', p.sex)}<label for="pc">Taille (cm)<input id="pc" value="${String(p.heightCm).replace('.', ',')}" inputmode="decimal" required></label></div><label for="pb">Date de naissance<input id="pb" type="date" value="${p.birthDate}" max="${isoDay()}" required></label>${err}<button class="go">Enregistrer</button></form><div><h2>Mes données</h2><p>Téléchargez tout le contenu de votre compte, enfants compris.</p><div class="row"><button data-a="dump">Télécharger mes données</button><button class="danger" data-a="kill">Supprimer mon compte</button></div><p class="gap"><a href="#confidentialite">Confidentialité</a></p><p class="mut">Constance aide à suivre et à partager vos mesures. Elle ne pose pas de diagnostic et ne remplace pas un médecin. Les repères de tension ne s’appliquent pas pendant la grossesse.</p></div></section>`}`;
  },
};

/** Carnets du compte : le sien et ceux des enfants. */
const family = () => `<section><h2>Enfants</h2><p class="mut">Gérez les carnets de vos enfants mineurs depuis votre compte. Vous passez d’un carnet à l’autre en haut de l’écran.</p>${S.me.profiles.map((p) => `<div class="li"><div><h3>${esc(p.name)}</h3><small>${ageAt(p.birthDate)} ans, ${format('taille', p.heightCm)} cm${p.isSelf ? ', votre profil' : isAdult(p) ? ', désormais majeur : téléchargez son relevé puis supprimez ce profil' : ', profil enfant'}</small></div><div class="row"><button data-a="who:${p.id}">${p.id === S.who ? 'Affiché' : 'Ouvrir'}</button>${p.isSelf ? '' : `<button data-a="kidel:${p.id}">Supprimer</button>`}</div></div>`).join('')}${isAdult(S.me.profiles[0]) ? `<details class="add"><summary>Ajouter un enfant</summary><form class="panel box0" data-s="kid">${inp('kn', 'Prénom', 'required maxlength="80" autocomplete="off"')}<div class="g2">${sexSelect('ksx', F.ksx, 1)}${inp('kcm', 'Taille (cm)', 'inputmode="decimal" required')}</div>${inp('kb', 'Date de naissance', `type="date" required max="${isoDay()}"`)}${check('kc', 'Je suis titulaire de l’autorité parentale et j’accepte l’enregistrement des données de santé de mon enfant.', 'required')}${err}<button class="go">Ajouter l’enfant</button><p class="mut gap">Dès 15 ans, un mineur peut consentir seul et créer son propre compte.</p></form></details>` : ''}</section>`;

/* ---------- Double authentification ---------- */
const pwForm = () => `<form data-s="newpw"><h2>Changer de mot de passe</h2>${pw('o1', 'Mot de passe actuel', 'autocomplete="current-password"')}${pw('o2', 'Nouveau mot de passe', 'minlength="12" autocomplete="new-password"')}<button>Changer</button></form>`;
/** Connexions du compte : les 5 dernières, le reste replié. */
function loginList() {
  const L = S.logins; if (!L) return '<p class="mut">Chargement…</p>';
  const row = (l) => `<div class="li log1"><div>${dt(l.at, long)} à ${hm(l.at)}<br><small>${l.client === 'app' ? 'Application Android' : 'Site web'}, IP ${esc(l.ip)}</small></div><span class="tag ${l.ok ? 'ok' : 'warn'}">${l.ok ? 'Réussie' : 'Échec'}</span></div>`;
  return `${L.slice(0, 5).map(row).join('') || '<p class="mut">Aucune connexion sur les 6 derniers mois.</p>'}${L.length > 5 ? `<details><summary>Voir les précédentes</summary>${L.slice(5).map(row).join('')}</details>` : ''}<p class="mut gap">Vous ne reconnaissez pas une connexion ? Changez votre mot de passe : vos autres appareils seront déconnectés.</p><button data-a="others">Déconnecter mes autres appareils</button>`;
}
const loadLogins = async () => { S.logins = await api('GET', '/me/logins'); if ($('logins')) $('logins').innerHTML = nbsp(loginList()); };
const qr = (text) => { const c = qrcode(0, 'M'); c.addData(text); c.make(); return c.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); };
function mfaPanel() {
  const m = S.mfa;
  if (m?.codes) return `<div class="panel"><h2>Vos codes de secours</h2><p>Gardez-les ailleurs que sur votre téléphone. Chacun sert une seule fois si vous perdez votre application. Ils ne seront plus affichés.</p><pre class="codes">${m.codes.join('\n')}</pre><div class="row"><button class="go" data-a="mfaok">J’ai noté mes codes</button><button data-a="codes">Télécharger</button></div></div>`;
  if (m?.key) return `<form class="panel" data-s="mfaon"><h2>Associer votre application</h2><p>Scannez ce code avec une application d’authentification, par exemple Aegis, FreeOTP ou Google Authenticator.</p><div class="qr">${qr(m.uri)}</div>${isApp ? `<p><a href="${esc(m.uri)}">Ouvrir mon application d’authentification</a></p>` : ''}<p>Ou recopiez cette clé :<br><code class="brk">${m.key.replace(/(.{4})(?=.)/g, '$1 ')}</code></p><label for="mc">Code à 6 chiffres<input id="mc" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" required></label>${err}<div class="row"><button class="go">Activer</button><button type="button" data-a="mfano">Annuler</button></div></form>`;
  return `<div><h2>Double authentification</h2>${S.me.mfa ? `<p><span class="tag ok">Activée</span></p><p>Un code de votre téléphone est demandé à chaque connexion.</p>${isAdmin() ? '' : '<button data-a="mfaoff">Désactiver</button>'}` : '<p>Protégez votre compte avec un code de votre téléphone, en plus du mot de passe.</p><button class="go" data-a="mfaset">Activer</button>'}</div>`;
}

/* ---------- Rendu ---------- */
let ticker;
const nbsp = (h) => h.replace(/ ([:?;!%»])(?=[\s<])/g, '\u00a0$1');
const topLink = (k, label, cls, ic) => `<a href="#${k}" class="${cls}" ${ic ? `aria-label="${label}" title="${label}"` : ''} ${S.view === k ? 'aria-current="page"' : ''}>${ic ? icon(ic) : label}</a>`;
function render(focus) {
  const active = document.activeElement?.id, open = $('tab')?.open; resetCharts(); clearInterval(ticker);
  const html = nbsp(VIEWS[S.view]());
  app.innerHTML = PUBLIC.includes(S.view) ? html : `<div class="app"><nav aria-label="Navigation principale"><b>Constance</b>${navOf().map(([k, l, d]) => `<a class="${d ? 'd' : ''}" href="#${k}" ${k === S.view ? 'aria-current="page"' : ''}>${icon(k)}${l}</a>`).join('')}</nav><main><div class="top">${!isAdmin() && S.me.profiles.length > 1 ? `<select id="who" data-c="who" aria-label="Carnet affiché">${S.me.profiles.map((p) => `<option value="${p.id}" ${p.id === S.who ? 'selected' : ''}>${esc(p.name)}, ${ageAt(p.birthDate)} ans</option>`).join('')}</select>` : ''}${topLink('compte', 'Mon compte', 'btn nw d-only')}<button data-a="logout" class="nw d-only">Quitter</button>${topLink('compte', 'Mon compte', 'btn ico m-only', 'reglages')}${isAdmin() ? '' : topLink('rappels', 'Rappels', 'btn ico m-only', 'rappels')}</div>${html}</main></div>`;
  observeCharts(app);
  if (open && $('tab')) $('tab').open = true;
  if (focus) { scrollTo(0, 0); app.querySelector('h1')?.focus({ preventScroll: true }); } else if (active) $(active)?.focus({ preventScroll: true });
  if (S.view === 'mesurer' && S.waitUntil) {
    const tick = () => { const r = Math.ceil((S.waitUntil - Date.now()) / 1e3); if (r <= 0) { S.waitUntil = 0; navigator.vibrate?.(200); render(); $('sys')?.focus(); } else $('tm').textContent = `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`; };
    ticker = setInterval(tick, 250); tick();
  }
}
let toastTimer;
const toast = (m) => { $('live').innerHTML = '<div class="toast"></div>'; $('live').firstChild.textContent = nbsp(m); clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('live').innerHTML = ''; }, 3500); };
const go = (v) => { if (location.hash.slice(1) === v) { S.view = v; render(true); } else location.hash = v; };
class Invalid extends Error {}
const bad = (m) => { throw new Invalid(m); };
function report(e, form) {
  if (e.status === 401 && S.me) { reset(); syncNotifications([], [], {}); setToken(null); go('connexion'); toast(e.message); return; }
  if (!(e instanceof Invalid) && e.status === undefined) console.error(e);
  const text = e instanceof Invalid || e.status !== undefined ? e.message : 'Une erreur inattendue est survenue. Réessayez.', slot = form?.querySelector('#err');
  if (slot) slot.textContent = text; else toast(text);
}
/** Boîte de confirmation ; renvoie null, ou le mot de passe saisi (chaîne vide si non demandé). */
const confirmBox = (title, text, yes, { danger, password, code } = {}) => new Promise((ok) => {
  const d = $('dlg'); d.innerHTML = nbsp(`<form method="dialog"><h2>${title}</h2><p>${text}</p>${password ? pw('dpw', 'Mot de passe', 'autocomplete="current-password"') : ''}${code ? '<label for="dcode">Code de vérification ou de secours<input id="dcode" required minlength="6" autocomplete="one-time-code"></label>' : ''}<div class="row"><button value="yes" class="${danger ? 'danger' : 'go'}">${yes}</button><button value="no" formnovalidate>Annuler</button></div></form>`);
  d.returnValue = ''; d.onclose = () => { const v = d.returnValue === 'yes' ? (code ? [$('dpw').value, $('dcode').value] : $('dpw')?.value ?? '') : null; d.innerHTML = ''; ok(v); }; d.showModal();
});

/** Valeur extrême : fenêtre avec le bon numéro à appeler, doublée d'une notification sur Android. */
function raiseAlert(list) {
  const hits = list.filter((m) => Date.now() - new Date(m.measuredAt) < DAY).map((m) => [m, ev(m)]).filter(([, r]) => r.call), hit = hits.find(([, r]) => r.call === '15') ?? hits[0]; if (!hit) return;
  const [m, r] = hit, doc = doctorToCall(contacts(), !adult()), M = METRICS[m.kind], sos = r.call === '15';
  const call15 = `<a class="btn ${sos ? 'sos' : ''}" href="tel:15">Appeler le 15</a>`, callDoc = doc ? `<a class="btn ${sos ? '' : 'go'}" href="tel:${esc(tel(doc.phone))}">Appeler ${esc(doc.name)}</a>` : '';
  const d = $('dlg'); d.innerHTML = nbsp(`<form method="dialog" class="al-box"><h2>${r.title}</h2><p class="tm">${format(m.kind, m.value, m.value2)} <small>${M.unit}</small></p><p><strong>${sos ? 'Cette valeur peut correspondre à une urgence.' : `Appelez votre ${adult() ? 'médecin traitant' : 'médecin ou pédiatre'}.`}</strong></p>${r.tips.map((t) => `<p>${t}</p>`).join('')}${sos ? '' : `<p>${URGENCE}</p>`}<div class="row">${sos ? call15 + callDoc : callDoc + call15}</div><p class="mut gap">Personne sourde ou malentendante : 114 par SMS.${doc || sos ? '' : ' Ajoutez le numéro de votre médecin dans « Praticiens » pour l’appeler d’ici.'}</p><button value="ok">J’ai compris</button></form>`);
  d.onclose = () => { d.innerHTML = ''; }; d.showModal(); notifyAlert(sos, S.who, m.kind).catch(console.error);
}

/* ---------- Données ---------- */
const contacts = () => (S.care[S.who] ?? EMPTY).contacts;
const allowNotifications = async () => { if (isApp && !(await askNotifications())) toast('Autorisez les notifications de Constance dans les réglages d’Android.'); };
const loadData = async () => { const who = S.who, d = await api('GET', `/profiles/${who}/measurements`); if (who === S.who) S.data = d; };
async function boot() {
  S.me = await api('GET', '/me'); if (isAdmin() || !S.me.profiles.length) return;
  if (!S.me.profiles.some((p) => p.id === S.who)) S.who = S.me.profiles[0].id;
  [S.reminders, S.shares] = await Promise.all([api('GET', '/reminders'), api('GET', '/shares'), loadData(), ...S.me.profiles.map(async (p) => { S.care[p.id] = await api('GET', `/profiles/${p.id}/care`); })]);
  F.doc ??= S.me.doctorEmail ?? ''; sync();
  // Des rappels sont actifs par défaut : Android demande l'autorisation une fois, à la première ouverture.
  if (isApp && !store.get('notifAsked') && S.reminders.some((r) => r.enabled)) { store.set('notifAsked', '1'); askNotifications().then((ok) => ok && sync()).catch(console.error); }
}
const sync = () => syncNotifications(S.reminders, S.me.profiles, S.care).catch((e) => { console.error(e); toast('Les notifications n’ont pas pu être programmées.'); });
const putProfile = (p) => { S.me.profiles = S.me.profiles.map((x) => (x.id === p.id ? p : x)); };
async function open(id) { S.who = id; S.data = []; S.share = null; S.result = null; S.readings = []; S.waitUntil = 0; S.series = false; S.edit = null; S.target = false; F = { doc: F.doc }; await loadData(); }
async function saveReminder(kind, enabled, schedule) {
  await api('PUT', `/profiles/${S.who}/reminders/${kind}`, { enabled, schedule });
  S.reminders = [...S.reminders.filter((r) => !(r.profileId === S.who && r.kind === kind)), { profileId: S.who, kind, enabled, schedule }];
  if (enabled) await allowNotifications();
}
const add = async (m) => { const r = await api('POST', `/profiles/${S.who}/measurements`, m); await loadData(); return r; };
const whenOf = () => { if (!F.when) return new Date().toISOString(); const d = new Date(F.when); if (Number.isNaN(+d) || d > Date.now() + 60e3) bad('La date de la mesure ne peut pas être dans le futur.'); return d.toISOString(); };
const heightOf = (id) => { const v = num($(id).value); return v >= 40 && v <= 230 ? v : bad('Entrez une taille entre 40 et 230 cm.'); };
const selection = () => ({ kinds: S.share.kinds, from: S.share.from, to: S.share.to, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });

/* ---------- Actions ---------- */
const ACT = {
  go, home: () => go(S.me ? 'compte' : 'connexion'), back: () => { if (S.step > 1) { S.step--; render(); } else go('connexion'); },
  mes: (k) => { Object.assign(S, { kind: k, readings: [], waitUntil: 0, result: null }); F.one = F.when = F.sys = F.dia = F.pul = ''; go('mesurer'); },
  sui: (k) => { S.chart = k; go('suivi'); }, per: (d) => { S.days = Number(d); render(); }, skip: () => { S.waitUntil = 0; render(); $('sys').focus(); },
  series: () => { S.series = true; render(); $('sd').focus(); }, noseries: () => { S.series = false; render(); },
  share: () => { S.share = { kinds: [], from: isoAgo(Math.min(S.days, 365)), to: isoDay() }; go('partager'); },
  span: (d) => { S.share.from = isoAgo(d); S.share.to = isoDay(); render(); },
  file: async (f) => { const s = selection(); await saveFile(await api('POST', `/profiles/${S.who}/export`, { ...s, format: f }, { blob: true }), `releve-${s.from}-${s.to}.${f}`); },
  dump: async () => saveFile(await api('GET', '/me/export', undefined, { blob: true }), 'constance-export.json'),
  who: async (id) => { await open(id); go('accueil'); },
  todoc: (id) => { F.doc = contacts().find((x) => x.id === id).email; render(); },
  target: async () => { if ((await confirmBox('Un objectif fixé par votre médecin', 'Seul un médecin peut définir un objectif de tension personnel, selon votre âge, vos maladies et vos traitements. Ne le choisissez jamais vous-même. Sans indication de sa part, gardez le repère de 135/85.', 'J’ai compris')) === null) return; S.target = true; render(); $('gs').focus(); },
  notarget: () => { S.target = false; render(); },
  cleartarget: async () => { putProfile(await api('PATCH', `/profiles/${S.who}`, { bpTarget: null })); render(); toast('Repère de 135/85 rétabli'); },
  mfaset: async () => { const v = await confirmBox('Activer la double authentification', 'Confirmez votre mot de passe pour commencer.', 'Continuer', { password: 1 }); if (v === null) return; S.mfa = await api('POST', '/me/mfa/setup', { password: v }); render(); $('mc').focus(); },
  others: async () => { if ((await confirmBox('Déconnecter vos autres appareils ?', 'Vous resterez connecté ici. Il faudra se reconnecter partout ailleurs.', 'Déconnecter')) === null) return; const { closed: n } = await api('POST', '/me/logout-others'); toast(n ? `${n} appareil${n > 1 ? 's' : ''} déconnecté${n > 1 ? 's' : ''}` : 'Aucun autre appareil connecté'); },
  mfano: () => { S.mfa = null; render(); }, mfaok: () => { S.mfa = null; render(); toast('Double authentification activée'); },
  codes: () => saveFile(new Blob([`Codes de secours Constance, ${S.me.email}\n\n${S.mfa.codes.join('\n')}\n`], { type: 'text/plain' }), 'constance-codes-de-secours.txt'),
  mfaoff: async () => { const v = await confirmBox('Désactiver la double authentification ?', 'Seul votre mot de passe protégera votre compte.', 'Désactiver', { danger: 1, password: 1, code: 1 }); if (v === null) return; await api('POST', '/me/mfa/disable', { password: v[0], code: v[1] }); S.me.mfa = false; render(); toast('Double authentification désactivée'); },
  del: async (id) => { if ((await confirmBox('Supprimer cette mesure ?', 'Elle disparaîtra du suivi et des prochains relevés.', 'Supprimer', { danger: 1 })) === null) return; await api('DELETE', `/measurements/${id}`); await boot(); render(); toast('Mesure supprimée'); },
  kidel: async (id) => { const p = S.me.profiles.find((x) => x.id === id); if ((await confirmBox(`Supprimer le profil de ${esc(p.name)} ?`, 'Toutes ses mesures seront effacées définitivement.', 'Supprimer', { danger: 1 })) === null) return; await api('DELETE', `/profiles/${id}`); await boot(); render(); toast('Profil supprimé'); },
  kill: async () => { const v = await confirmBox('Supprimer votre compte ?', 'Votre compte, vos mesures et celles de vos enfants seront effacés définitivement.', 'Supprimer mon compte', { danger: 1, password: 1 }); if (v === null) return; await api('POST', '/me/delete', { password: v }); leave(); toast('Compte supprimé'); },
  logout: async () => { try { await api('POST', '/auth/logout'); } finally { leave(); } },
};
function leave() { setToken(null); syncNotifications([], [], {}); F = {}; reset(); go('connexion'); }

const entered = async (r) => { if (isApp) setToken(r.token); await boot(); go(isAdmin() ? 'admin' : 'accueil'); };
let secret = ''; // jeton reçu par e-mail
const SUBMIT = {
  async login() {
    if (isApp) setServer($('srv').value.trim());
    const r = await api('POST', '/auth/login', { email: $('mail').value.trim(), password: $('pw').value, client: isApp ? 'app' : 'web' });
    if (r.mfa) { S.ticket = r.mfa; F.otp = ''; return go('code'); }
    await entered(r);
  },
  async code() { const r = await api('POST', '/auth/mfa', { ticket: S.ticket, code: $('otp').value.trim(), client: isApp ? 'app' : 'web' }); S.ticket = null; F.otp = ''; await entered(r); },
  async profile() { heightOf('ncm'); await api('POST', '/me/profile', { name: F.nn, sex: $('nsx').value, birthDate: F.nb, heightCm: num(F.ncm), consent: true }); await boot(); go('accueil'); },
  async target() {
    const sys = num($('gs').value), dia = num($('gd').value); if (!(sys >= 100 && sys <= 170 && dia >= 55 && dia <= 105 && Number.isInteger(sys + dia))) bad('Entrez un objectif entre 100/55 et 170/105.');
    putProfile(await api('PATCH', `/profiles/${S.who}`, { bpTarget: { sys, dia, fixedByDoctor: true } })); S.target = false; render(); toast('Objectif enregistré');
  },
  async mfaon() { S.mfa = await api('POST', '/me/mfa/enable', { code: $('mc').value.replace(/\s/g, '') }); S.me.mfa = true; render(); },
  async signup() {
    if (S.step === 1) { if (isApp) setServer($('srv').value.trim()); F.nmail = F.nmail.trim(); S.step = 2; return render(true); }
    if (S.step === 2) { F.nsx = $('nsx').value; heightOf('ncm'); if (ageAt(F.nb) < 15) bad('Avant 15 ans, un parent crée le profil depuis son propre compte.'); S.step = 3; return render(true); }
    await api('POST', '/auth/signup', { email: F.nmail, password: $('npw').value, consent: true, name: F.nn, sex: F.nsx, birthDate: F.nb, heightCm: num(F.ncm) });
    S.step = 4; render(true);
  },
  async verify() { await api('POST', '/auth/verify', { token: secret }); go('connexion'); toast('Adresse confirmée. Connectez-vous.'); },
  async forgot() { if (isApp) setServer($('srv').value.trim()); await api('POST', '/auth/forgot', { email: $('mail').value.trim() }); go('connexion'); toast('Si un compte existe, un lien vient de partir vers cette adresse.'); },
  async reset() { await api('POST', '/auth/reset', { token: secret, password: $('rpw').value }); go('connexion'); toast('Mot de passe enregistré. Connectez-vous.'); },
  async series() {
    const start = $('sd').value, schedule = { freq: reminder('ta').schedule.freq, start, morning: $('sm').value, evening: $('se').value };
    putProfile(await api('PATCH', `/profiles/${S.who}`, { bpSeriesStart: start })); await saveReminder('ta', true, schedule);
    S.series = false; sync(); render(true); toast('Série lancée');
  },
  async one() {
    const m = METRICS[S.kind], v = num(F.one); if (!(v >= m.min && v <= m.max)) bad(`Entrez une valeur entre ${String(m.min).replace('.', ',')} et ${m.max} ${m.unit}.`);
    S.result = await add({ kind: S.kind, value: v, measuredAt: whenOf() }); if (S.kind === 'taille') S.me = await api('GET', '/me'); F.one = F.when = ''; render(true); raiseAlert(S.result);
  },
  async bp() {
    const a = num(F.sys), b = num(F.dia), c = F.pul?.trim() ? num(F.pul) : null, int = Number.isInteger;
    if (!(int(a) && int(b) && a >= 60 && a <= 280 && b >= 30 && b <= 180)) bad('Vérifiez les chiffres : systolique de 60 à 280, diastolique de 30 à 180.');
    if (a <= b) bad('La systolique doit être plus grande que la diastolique.');
    if (c !== null && !(int(c) && c >= 25 && c <= 250)) bad('Entrez un pouls entre 25 et 250, ou laissez le champ vide.');
    const all = [...S.readings, [a, b, c]];
    if (all.length === 3) { S.result = await add({ kind: 'ta', readings: all, measuredAt: whenOf() }); S.readings = []; F.when = ''; } else { S.readings = all; S.waitUntil = Date.now() + WAIT; }
    F.sys = F.dia = F.pul = ''; render(!!S.result); if (S.result) raiseAlert(S.result);
  },
  async rem(form) {
    const k = form.dataset.k, on = $(`on-${k}`).checked;
    await saveReminder(k, on, k === 'ta' ? { freq: $('f-ta').value, start: $('d-ta').value, morning: $('t1-ta').value, evening: $('t2-ta').value } : { freq: $(`f-${k}`).value, time: $(`t-${k}`).value, start: $(`d-${k}`).value });
    sync(); render(); toast(on ? 'Rappel enregistré' : 'Rappel désactivé');
  },
  async share() {
    const s = selection(), to = F.doc.trim(), copy = $('copy').checked;
    if ((await confirmBox('Envoyer ce relevé ?', `<strong>${s.kinds.map((k) => METRICS[k].name).join(', ')}</strong><br>du ${dt(s.from + 'T12:00', long)} au ${dt(s.to + 'T12:00', long)}<br>à <strong>${esc(to)}</strong><br><br>Le médecin verra le nom de ${esc(P().name)} et votre adresse e-mail pour vous répondre.`, 'Envoyer')) === null) return;
    await api('POST', `/profiles/${S.who}/share`, { ...s, email: to, message: (F.msg ?? '').trim(), copy });
    F.msg = ''; F.doc = to; S.shares = await api('GET', '/shares'); render(true); toast(`Relevé envoyé à ${to}`);
  },
  async kid() {
    const p = await api('POST', '/profiles', { name: F.kn, sex: $('ksx').value, birthDate: F.kb, heightCm: heightOf('kcm'), guardian: true });
    S.me.profiles.push(p); F.kn = F.kcm = F.kb = ''; render(); toast('Profil enfant ajouté');
  },
  async self() { putProfile(await api('PATCH', `/profiles/${S.me.profiles[0].id}`, { name: $('pn').value, sex: $('ps').value, heightCm: heightOf('pc'), birthDate: $('pb').value })); render(); toast('Profil enregistré'); },
  async newpw() { await api('POST', '/me/password', { current: $('o1').value, password: $('o2').value }); render(); toast('Mot de passe changé. Vos autres appareils sont déconnectés.'); },
};

const ctx = { get S() { return S; }, get F() { return F; }, P: () => P(), inp, check, err, render, toast, confirmBox, sync: () => sync(), reminder, allowNotifications };
const CARE = care(ctx), ADM = admin(ctx);
Object.assign(VIEWS, CARE.VIEWS, ADM.VIEWS); Object.assign(ACT, CARE.ACT, ADM.ACT); Object.assign(SUBMIT, CARE.SUBMIT, ADM.SUBMIT);

app.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const [a, ...x] = b.dataset.a.split(':'); b.disabled = true;
  try { await ACT[a](x.join(':')); } catch (er) { report(er); } finally { b.disabled = false; }
});
app.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target, b = f.querySelector('button:not([type=button])'); if (b.disabled) return; b.disabled = true;
  if (f.querySelector('#err')) f.querySelector('#err').textContent = '';
  try { await SUBMIT[f.dataset.s](f); } catch (er) { report(er, f); } finally { b.disabled = false; }
});
app.addEventListener('input', (e) => { const t = e.target; if (t.id && !['password', 'checkbox'].includes(t.type) && !t.dataset.c) F[t.id] = t.value; });
app.addEventListener('change', async (e) => {
  const t = e.target, [a, x] = (t.dataset.c ?? '').split(':');
  if (a === 'who') { try { await ACT.who(t.value); } catch (er) { report(er); } }
  if (a === 'vrem') { try { await saveReminder('vaccins', t.checked, {}); sync(); toast(t.checked ? 'Rappels activés' : 'Rappels désactivés'); } catch (er) { t.checked = !t.checked; report(er); } }
  if (a === 'kind') { S.share.kinds = t.checked ? [...S.share.kinds, x] : S.share.kinds.filter((k) => k !== x); render(); }
  if ((a === 'from' || a === 'to') && t.value) { S.share[a] = t.value; render(); }
});

function route() {
  let h = location.hash.slice(1); const m = h.match(/^(confirmer|motdepasse)=([\w-]{43})$/);
  if (m) { secret = m[2]; h = m[1]; history.replaceState(null, '', `#${h}`); }
  if (!VIEWS[h] || (['confirmer', 'motdepasse'].includes(h) && !secret)) h = S.me ? 'accueil' : 'connexion';
  if (!PUBLIC.includes(h) && !S.me) h = 'connexion';
  if (h === 'code' && !S.ticket) h = 'connexion';
  if (S.me && ['connexion', 'inscription', 'oubli', 'code', 'profil'].includes(h)) h = 'accueil';
  if (S.me && !['confidentialite', 'motdepasse', 'confirmer'].includes(h)) {
    if (isAdmin()) { if (h !== 'compte' && !ADMIN_NAV.some(([k]) => k === h)) h = 'admin'; if (!S.me.mfa) h = 'compte'; } else if (!S.me.profiles.length) h = 'profil'; else if (ADM.VIEWS[h]) h = 'accueil';
  }
  if (S.view !== h) { S.edit = null; S.target = false; S.mfa = null; }
  if (h !== 'inscription') S.step = 1; if (h !== 'mesurer') S.result = null; if (h !== 'accueil') S.series = false;
  S.view = h; render(true); if (isAdmin()) ADM.load(h).catch(report); if (S.me && h === 'compte') loadLogins().catch(report);
}
addEventListener('hashchange', route);
const refresh = () => { if (S.me && !isAdmin() && S.me.profiles.length && !S.edit && !S.target && !S.mfa && !document.querySelector('dialog[open]') && !['mesurer', 'partager'].includes(S.view)) boot().then(() => render()).catch(report); };
addEventListener('app-resume', refresh);
/** Ouverte sans réseau, l'app reprend la session enregistrée dès que le serveur répond. */
const resume = async () => { if (S.me || !isApp || !store.get('token') || S.view !== 'connexion') return; try { await boot(); route(); } catch (e) { S.me = null; if (e.status === 401) setToken(null); else if (e.status) report(e); } };
addEventListener('online', resume); addEventListener('app-resume', resume);
store.set('fiches', null); // ancienne copie de la fiche d'urgence, fonction retirée

const ready = (async () => {
  if (!isApp || getServer()) {
    api('GET', '/config').then((c) => { S.config = c; if (['connexion', 'confidentialite'].includes(S.view)) render(); }).catch(() => {});
    try { await boot(); } catch (e) { if (e.status !== 401) report(e); }
  }
  route();
})();
onNotificationTap(async ({ profile, kind }) => { await ready; if (!S.me) return; try { if (S.me.profiles.some((p) => p.id === profile)) await open(profile); if (METRICS[kind]) ACT.mes(kind); else go(VIEWS[kind] ? kind : 'accueil'); } catch (e) { report(e); } });
onBack(() => { if ($('dlg').open) { $('dlg').close('no'); return true; } if (['accueil', 'admin', 'connexion'].includes(S.view)) return false; go(S.me ? 'accueil' : 'connexion'); return true; });
