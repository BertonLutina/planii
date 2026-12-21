/** Adresse e-mail valide : un « @ » obligatoire, un domaine avec un point et une extension d'au moins 2 caractères.
 *  « queweta.secretariat.be » (un site web, sans @) est refusé. */
export const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/

export const isEmail = (v: unknown): boolean => {
  const e = String(v ?? '').trim()
  return e.length <= 254 && EMAIL_RE.test(e)
}
