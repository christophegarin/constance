/** Ce qui change entre le navigateur et l'app Android. */
import { Capacitor } from '@capacitor/core';
import { REMINDERS, occurrences, seriesTimes } from '@constance/shared';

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
export function syncNotifications(reminders, profiles) {
  if (!isApp) return Promise.resolve();
  return (chain = chain.catch(() => {}).then(() => program(reminders, profiles)));
}
async function program(reminders, profiles) {
  const L = await plugin(), old = (await L.getPending()).notifications;
  if (old.length) await L.cancel({ notifications: old.map(({ id }) => ({ id })) });
  if ((await L.checkPermissions()).display !== 'granted') return;
  await L.createChannel({ id: 'rappels', name: 'Rappels de mesure', importance: 4, visibility: 0 });
  const out = [];
  for (const r of reminders) {
    const p = profiles.find((x) => x.id === r.profileId), R = REMINDERS[r.kind];
    if (!r.enabled || !p || !R) continue;
    // Texte neutre : ni valeur de santé ni conclusion sur l'écran verrouillé.
    const base = { title: R.notif, body: p.isSelf ? R.body : `Pour ${p.name}. ${R.body}`, extra: { profile: p.id, kind: r.kind } };
    if (r.kind === 'ta') { if (p.bpSeriesStart) for (const at of seriesTimes(p.bpSeriesStart, r.schedule)) out.push({ ...base, at }); continue; }
    if (r.schedule.freq === 'daily') { const [hour, minute] = r.schedule.time.split(':').map(Number); out.push({ ...base, on: { hour, minute } }); continue; }
    for (const at of occurrences(r.schedule, new Date(), 12)) out.push({ ...base, at });
  }
  // Android limite les alarmes par application (500). Les plus proches d'abord.
  out.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const notifications = out.slice(0, 300).map(({ at, on, ...n }, i) => ({ ...n, id: i + 1, channelId: 'rappels', isExactNotification: false, schedule: { ...(on ? { on } : { at }), allowWhileIdle: true } }));
  if (notifications.length) await L.schedule({ notifications });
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
