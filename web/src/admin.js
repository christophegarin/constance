/** Administration : des comptes et des totaux, jamais de donnée de santé. */
import { METRICS } from '@constance/shared';
import { $, esc, dt, hm, fr } from './ui.js';
import { api } from './api.js';

const STATUS = { active: ['Actif', 'ok'], pending: ['En attente d’activation', 'warn'], suspended: ['Suspendu', 'alert'] };
const when = (t) => `${dt(t, { day: 'numeric', month: 'short', year: 'numeric' })} à ${hm(t)}`, client = (x) => (x === 'app' ? 'Android' : 'web');
const plural = (n, w) => `${fr(n)} ${w}${n > 1 ? 's' : ''}`;

/** Colonnes hebdomadaires : une seule teinte, valeur au survol, au focus et dans le tableau. */
function columns(title, rows, unit) {
  const max = Math.max(...rows.map((r) => r.n), 1), top = [1, 2, 5, 10, 20, 50].map((x) => x * 10 ** Math.max(0, Math.floor(Math.log10(max)) - 1)).find((x) => x >= max) ?? 10 ** Math.ceil(Math.log10(max));
  const lab = (r) => dt(r.day + 'T12:00');
  return `<section><h2>${title}</h2><div class="cols" role="img" aria-label="${title}. Les valeurs figurent dans le tableau."><span class="max">${fr(top)}</span><span class="mid">${top > 1 ? fr(top / 2, top % 2 && top < 10 ? 1 : 0) : ''}</span><div class="bars">${rows.map((r) => `<span data-t="Semaine du ${lab(r)} : ${plural(r.n, unit)}"><i style="height:${(r.n / top) * 100}%"></i></span>`).join('')}</div><div class="ax"><span>${lab(rows[0])}</span><span>${lab(rows[Math.floor(rows.length / 2)])}</span><span>${lab(rows.at(-1))}</span></div></div><details><summary>Voir en tableau</summary><table><tr><th>Semaine du</th><th>Nombre</th></tr>${rows.toReversed().map((r) => `<tr><td>${lab(r)}</td><td>${fr(r.n)}</td></tr>`).join('')}</table></details></section>`;
}
const hbars = (rows) => { const max = Math.max(...rows.map((r) => r[1]), 1); return `<div class="hb">${rows.map(([l, n]) => `<span>${l}</span><span><i style="width:${(n / max) * 100}%"></i><b>${fr(n)}</b></span>`).join('')}</div>`; };

export function admin(c) {
  const A = () => c.S.admin;
  const VIEWS = {
    admin() {
      const s = A().stats; if (!s) return '<h1 tabindex="-1">Administration</h1><p class="mut">Chargement…</p>';
      let sum = s.accounts.users - s.signups.reduce((a, r) => a + r.n, 0); const total = s.signups.map((r) => ({ day: r.day, n: (sum += r.n) })), u = s.usage;
      const tile = (l, n, t = '') => `<div class="tile">${l}<strong>${fr(n)}</strong><small>${t}</small></div>`;
      return `<h1 tabindex="-1">Administration</h1><p class="mut">Des totaux uniquement : aucune donnée de santé d’un utilisateur n’est accessible ici.</p><section><div class="tiles">${tile('Comptes utilisateurs', s.accounts.users, s.accounts.pending ? `dont ${fr(s.accounts.pending)} en attente` : 'tous activés')}${tile('Connectés sur 30 jours', s.accounts.logged, 'nouvelles connexions')}${tile('Mesures enregistrées', s.measurements.total, `${fr(s.measurements.month)} sur 30 jours`)}${tile('Double authentification', s.accounts.mfa, `sur ${plural(s.accounts.users, 'compte')}`)}</div></section>
<div class="two">${columns('Comptes utilisateurs', total, 'compte')}${columns('Mesures enregistrées par semaine', s.measures, 'mesure')}</div>
<div class="two"><section><h2>Mesures par type</h2>${hbars(s.kinds.map((k) => [METRICS[k.kind].name, k.n]).sort((a, b) => b[1] - a[1]))}</section><section><h2>Usage sur 30 jours</h2>${hbars([['Connexions web', u.login_web ?? 0], ['Connexions Android', u.login_app ?? 0], ['Envois au médecin', u.share ?? 0], ['PDF téléchargés', u.pdf ?? 0], ['CSV téléchargés', u.csv ?? 0]])}</section></div>`;
    },
    comptes() {
      const L = A().list, pages = L ? Math.ceil(L.total / 50) : 0;
      return `<div class="row sp"><div><h1 tabindex="-1">Comptes</h1><p class="mut">${L ? plural(L.total, 'compte') : 'Chargement…'}</p></div></div><div class="two wide-l"><div><form class="row" data-s="asearch" role="search"><label for="aq" class="grow">Rechercher une adresse<input id="aq" type="search" value="${esc(A().q)}" autocomplete="off"></label><button>Rechercher</button></form>${(L?.users ?? []).map((u) => {
        const [st, cl] = STATUS[u.status], open = A().open === u.id;
        return `<div class="li"><div><h3 class="brk">${esc(u.email)}</h3><span class="tag ${cl}">${st}</span> ${u.role === 'admin' ? '<span class="tag">Admin</span> ' : ''}${u.mfa ? '<span class="tag">Double authentification</span>' : ''}<p class="m0"><small>Créé le ${dt(u.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}<br>${u.lastLogin ? `Dernière connexion le ${when(u.lastLogin.at)}, IP ${esc(u.lastLogin.ip)}, ${client(u.lastLogin.client)}` : 'Jamais connecté'}</small></p></div><button data-a="aopen:${u.id}" aria-expanded="${open}">${open ? 'Fermer' : 'Gérer'}</button></div>${open ? `<div class="panel"><div class="row"><button data-a="apw:${u.id}">${u.status === 'pending' ? 'Renvoyer l’invitation' : 'Envoyer un lien de mot de passe'}</button>${u.self ? '' : `${u.mfa ? `<button data-a="amfa:${u.id}">Réinitialiser la double authentification</button>` : ''}${u.sessions ? `<button data-a="aout:${u.id}">Déconnecter ses ${plural(u.sessions, 'appareil')}</button>` : ''}<button data-a="asus:${u.id}">${u.status === 'suspended' ? 'Réactiver' : 'Suspendre'}</button><button class="danger" data-a="adel:${u.id}">Supprimer</button>`}</div><h3 class="gap">Dernières connexions</h3>${A().logins?.length ? `<div class="scroll"><table><tr><th>Date</th><th>IP</th><th>Depuis</th><th>Résultat</th></tr>${A().logins.map((l) => `<tr><td>${when(l.at)}</td><td>${esc(l.ip)}</td><td>${client(l.client)}</td><td>${l.ok ? 'Réussie' : 'Échec'}</td></tr>`).join('')}</table></div>` : '<p class="mut">Aucune connexion sur les 6 derniers mois.</p>'}</div>` : ''}`; }).join('')}${pages > 1 ? `<div class="row gap">${L.page > 0 ? `<button data-a="apage:${L.page - 1}">Page précédente</button>` : ''}<span class="mut">Page ${L.page + 1} sur ${pages}</span>${L.page + 1 < pages ? `<button data-a="apage:${L.page + 1}">Page suivante</button>` : ''}</div>` : ''}</div>
<form class="panel" data-s="anew"><h2>Créer un compte</h2>${c.inp('anm', 'Adresse e-mail', 'type="email" required autocomplete="off"')}<label for="anr">Type de compte<select id="anr"><option value="user">Utilisateur</option><option value="admin">Administrateur</option></select></label>${c.err}<button class="go">Créer et envoyer l’invitation</button><p class="mut gap">La personne reçoit un lien pour choisir son mot de passe. Vous ne le voyez jamais. Un compte administrateur n’a pas de carnet de santé.</p></form></div>`;
    },
    journal: () => `<h1 tabindex="-1">Journal</h1><p class="mut">Les actions des administrateurs, conservées un an.</p>${A().log?.length ? `<div class="scroll"><table><tr><th>Date</th><th>Par</th><th>Action</th><th>Compte</th></tr>${A().log.map((l) => `<tr><td>${when(l.at)}</td><td>${esc(l.admin)}</td><td>${esc(l.action)}</td><td>${esc(l.target)}</td></tr>`).join('')}</table></div>` : '<p>Aucune action pour le moment.</p>'}`,
  };
  const list = async (page = A().list?.page ?? 0) => { A().list = await api('GET', `/admin/users?page=${page}&q=${encodeURIComponent(A().q)}`); };
  const user = (id) => A().list.users.find((u) => u.id === id);
  const act = async (id, method, path, body, done) => { await api(method, `/admin/users/${id}${path}`, body); await list(); c.render(); c.toast(done); };
  const sure = async (...a) => (await c.confirmBox(...a)) !== null;
  const ACT = {
    aopen: async (id) => { if (A().open === id) A().open = null; else { A().logins = await api('GET', `/admin/users/${id}/logins`); A().open = id; } c.render(); },
    apage: async (p) => { A().open = null; await list(Number(p)); c.render(true); },
    apw: async (id) => { if (await sure('Envoyer un lien ?', `<strong>${esc(user(id).email)}</strong> recevra un lien pour choisir un nouveau mot de passe.`, 'Envoyer le lien')) await act(id, 'POST', '/password', undefined, 'Lien envoyé'); },
    amfa: async (id) => { if (await sure('Réinitialiser la double authentification ?', `Vérifiez d’abord l’identité de la personne. <strong>${esc(user(id).email)}</strong> sera déconnecté partout et prévenu par e-mail. Son mot de passe restera nécessaire.`, 'Réinitialiser', { danger: 1 })) await act(id, 'POST', '/mfa-reset', undefined, 'Double authentification réinitialisée'); },
    aout: async (id) => act(id, 'POST', '/logout', undefined, 'Appareils déconnectés'),
    asus: async (id) => { const u = user(id), on = u.status !== 'suspended'; if (!on || await sure('Suspendre ce compte ?', `<strong>${esc(u.email)}</strong> ne pourra plus se connecter. Ses données sont conservées.`, 'Suspendre', { danger: 1 })) await act(id, 'POST', '/suspend', { on }, on ? 'Compte suspendu' : 'Compte réactivé'); },
    adel: async (id) => { if (await sure('Supprimer ce compte ?', `Le compte <strong>${esc(user(id).email)}</strong> et toutes ses données seront effacés définitivement.`, 'Supprimer', { danger: 1 })) { A().open = null; await act(id, 'DELETE', '', undefined, 'Compte supprimé'); } },
  };
  const SUBMIT = {
    async asearch() { A().q = $('aq').value.trim(); A().open = null; await list(0); c.render(); },
    async anew() { const m = $('anm').value.trim(); try { await api('POST', '/admin/users', { email: m, role: $('anr').value }); } finally { await list(0); } c.F.anm = ''; c.render(); c.toast(`Invitation envoyée à ${m}`); },
  };
  /** Données de la page demandée, chargées après l'affichage. */
  const load = async (v) => { if (v === 'admin') A().stats = await api('GET', '/admin/stats'); else if (v === 'comptes') await list(); else if (v === 'journal') A().log = await api('GET', '/admin/log'); else return; if (c.S.view === v) c.render(); };
  return { VIEWS, ACT, SUBMIT, load };
}
