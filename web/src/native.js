/** Ce qui change entre le navigateur et l'app Android. */
import { Capacitor } from '@capacitor/core';
import { REMINDERS, PREVENTION, occurrences, seriesTimes, seriesStarts, preventionAlarms, vaccineAlarms } from '@constance/shared';

export const isApp = Capacitor.isNativePlatform();

/** Enregistre un fichier (navigateur) ou ouvre la feuille de partage (Android). */
export async function saveFile(blob, name) {
  if (!isApp) {
    const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000); return;
  }
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const data = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
  try { await Share.share({ title: name, files: [uri] }); } catch (e) { if (!/cancel/i.test(e.message)) throw e; }
}

const plugin = async () => (await import('@capacitor/local-notifications')).LocalNotifications;

/** Demande l'autorisation d'afficher des notifications. Renvoie true si elle est accordée. */
export async function askNotifications() {
  if (!isApp) return false;
  return (await (await plugin()).requestPermissions()).display === 'granted';
}

let chain = Promise.resolve();
/** Reprogramme toutes les notifications sur le téléphone ; elles se déclenchent ensuite sans réseau. */
export function syncNotifications(reminders, profiles, care) {
  if (!isApp) return Promise.resolve();
  return (chain = chain.catch(() => {}).then(() => program(reminders, profiles, care)));
}
async function program(reminders, profiles, care) {
  const L = await plugin(), old = (await L.getPending()).notifications;
  if (old.length) await L.cancel({ notifications: old.map(({ id }) => ({ id })) });
  if ((await L.checkPermissions()).display !== 'granted') return;
  await L.createChannel({ id: 'rappels', name: 'Rappels de mesure', importance: 4, visibility: 0 });
  const out = [];
  for (const r of reminders) {
    const p = profiles.find((x) => x.id === r.profileId), R = REMINDERS[r.kind];
    if (!r.enabled || !p || !R) continue;
    if (r.kind === 'vaccins') { for (const [at, name] of vaccineAlarms(p.birthDate, care[p.id]?.vaccinations ?? [])) out.push({ title: R.notif, body: `${p.isSelf ? '' : `Pour ${p.name}. `}${name}. Parlez-en à un professionnel de santé.`, extra: { profile: p.id, kind: 'vaccins' }, at }); continue; }
    // Texte neutre : ni valeur de santé ni conclusion sur l'écran verrouillé.
    const base = { title: R.notif, body: p.isSelf ? R.body : `Pour ${p.name}. ${R.body}`, extra: { profile: p.id, kind: r.kind } };
    if (r.kind === 'ta') { for (const day of new Set([p.bpSeriesStart, ...seriesStarts(r.schedule)].filter(Boolean))) for (const at of seriesTimes(day, r.schedule)) out.push({ ...base, at }); continue; }
    if (r.schedule.freq === 'daily') { const [hour, minute] = r.schedule.time.split(':').map(Number); out.push({ ...base, on: { hour, minute } }); continue; }
    for (const at of occurrences(r.schedule, new Date(), 12)) out.push({ ...base, at });
  }
  for (const p of profiles) for (const x of care[p.id]?.prevention ?? []) for (const [at, title] of preventionAlarms(x)) out.push({ title, body: `${p.isSelf ? '' : `Pour ${p.name}. `}${PREVENTION[x.kind]?.title ?? x.title}`, extra: { profile: p.id, kind: 'prevention' }, at });
  // Android limite les alarmes par application (500). Les plus proches d'abord.
  out.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const notifications = out.slice(0, 300).map(({ at, on, ...n }, i) => ({ ...n, id: i + 1, channelId: 'rappels', isExactNotification: false, schedule: { ...(on ? { on } : { at }), allowWhileIdle: true } }));
  if (notifications.length) await L.schedule({ notifications });
}
/** Notification immédiate après une valeur extrême. Sans valeur ni diagnostic : elle peut s'afficher sur l'écran verrouillé. */
export async function notifyAlert(emergency, profile, kind) {
  if (!isApp) return;
  const L = await plugin(); if ((await L.checkPermissions()).display !== 'granted' && !(await askNotifications())) return;
  await L.createChannel({ id: 'alertes', name: 'Valeurs extrêmes', importance: 5, visibility: 0 });
  await L.schedule({ notifications: [{ id: 9000, channelId: 'alertes', title: emergency ? 'Mesure à vérifier : appelez le 15' : 'Mesure à vérifier : appelez votre médecin', body: emergency ? 'Reprenez la mesure. Si elle se confirme, appelez le 15 ou le 112.' : 'Reprenez la mesure. En cas de malaise ou d’aggravation, appelez le 15.', extra: { profile, kind }, isExactNotification: false }] });
}
export async function onNotificationTap(fn) {
  if (isApp) await (await plugin()).addListener('localNotificationActionPerformed', (e) => fn(e.notification.extra ?? {}));
}
export async function onBack(fn) {
  if (!isApp) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => { if (!fn()) App.minimizeApp(); });
  await App.addListener('resume', () => dispatchEvent(new Event('app-resume')));
}
