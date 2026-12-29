import { isApp } from './native.js';

export const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* stockage indisponible */ } } };
export const getServer = () => (isApp ? store.get('server') || import.meta.env.VITE_API_URL || '' : '');
export function setServer(input) {
  const u = new URL(/^https?:\/\//.test(input) ? input : `https://${input}`);
  if (u.protocol !== 'https:') throw new Error('L’adresse doit commencer par https://');
  if (u.origin !== getServer()) store.set('token', null); // ne jamais envoyer un jeton à un autre serveur
  store.set('server', u.origin);
}
export const setToken = (t) => store.set('token', t);
export class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }

export async function api(method, path, body, { blob = false } = {}) {
  const token = isApp ? store.get('token') : null; let r;
  try {
    r = await fetch(`${getServer()}/api${path}`, { method, credentials: isApp ? 'omit' : 'same-origin', signal: AbortSignal.timeout(45000), headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  } catch { throw new ApiError(0, 'Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.'); }
  if (!r.ok) throw new ApiError(r.status, (await r.json().catch(() => ({}))).error || 'Le serveur a rencontré un problème.');
  return blob ? r.blob() : r.json();
}
