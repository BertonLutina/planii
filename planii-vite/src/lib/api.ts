export const API = (import.meta.env.VITE_API_URL as string) || 'https://api.planii.app/api'
const TKEY = 'planii.token'

export const getTok = () => localStorage.getItem(TKEY)
/** Drop any runtime cache (everything except Workbox's static precache) so no account data outlives a session. */
function purgeRuntimeCaches() {
  if (typeof caches === 'undefined') return
  caches.keys()
    .then((names) => Promise.all(names.filter((n) => !n.startsWith('workbox-precache')).map((n) => caches.delete(n))))
    .catch(() => { /* best effort */ })
}

export const setTok = (t: string | null) => {
  if (t) { localStorage.setItem(TKEY, t); return }
  localStorage.removeItem(TKEY)
  purgeRuntimeCaches()
}

/** Absolute URL for a stored `/uploads/...` path (or pass-through if already absolute). */
export function mediaUrl(path?: string | null): string | null {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) return path
  const base = API.replace(/\/$/, '')
  const rel = path.startsWith('/') ? path : '/' + path
  return base + rel
}

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getTok() ? { Authorization: 'Bearer ' + getTok() } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  let data: any = null
  try { data = await res.json() } catch { /* ignore */ }
  if (!res.ok) throw new Error((data && data.error) || `Erreur ${res.status}`)
  return data as T
}

/** Multipart upload (do not set Content-Type — browser sets boundary). */
export async function apiUpload<T = any>(path: string, file: File, field = 'file'): Promise<T> {
  const fd = new FormData()
  fd.append(field, file)
  const res = await fetch(API + path, {
    method: 'POST',
    headers: {
      ...(getTok() ? { Authorization: 'Bearer ' + getTok() } : {}),
    },
    body: fd,
  })
  let data: any = null
  try { data = await res.json() } catch { /* ignore */ }
  if (!res.ok) throw new Error((data && data.error) || `Erreur ${res.status}`)
  return data as T
}

/** Envoi multipart avec progression (0-100) : un fichier de 20 Mo prend du temps, l'utilisateur doit le voir avancer. */
export function apiUploadProgress<T = any>(path: string, file: File, onProgress: (pct: number) => void, field = 'file'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', API + path)
    const tok = getTok()
    if (tok) xhr.setRequestHeader('Authorization', 'Bearer ' + tok)
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)) }
    xhr.onload = () => {
      let data: any = null
      try { data = JSON.parse(xhr.responseText) } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as T)
      else reject(new Error((data && data.error) || `Erreur ${xhr.status}`))
    }
    xhr.onerror = () => reject(new Error('Connexion perdue pendant l’envoi'))
    const fd = new FormData()
    fd.append(field, file)
    xhr.send(fd)
  })
}
