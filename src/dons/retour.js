// Retour de la page de paiement Stripe d'un don : `index.html?don=merci&session_id=cs_…` (payé)
// ou `index.html?don=annule#don` (abandon). L'adresse est lue une seule fois au chargement, puis nettoyée
// pour qu'un rechargement ne rejoue pas le retour. Le don lui-même est confirmé par le serveur auprès de Stripe.

// Clé de stockage de session : identifiant du don en cours (passage chez Stripe).
const STORAGE_KEY = 'imperium.don.session';
// Forme d'un identifiant de session Stripe : « cs_test_ » ou « cs_live_ », puis 8 à 250 lettres ou chiffres.
export const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{8,250}$/;

/** Garde l'identifiant du don pendant le passage chez Stripe (pour fermer la page de paiement en cas d'abandon). */
export function rememberDonation(id) {
  try { sessionStorage.setItem(STORAGE_KEY, id); } catch { /* stockage indisponible : la page de paiement expirera seule */ }
}

function takeStored() {
  try {
    const id = sessionStorage.getItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    return id && SESSION_ID.test(id) ? id : null;
  } catch { return null; }
}

/** Lit l'adresse : { kind: 'paid', id } | { kind: 'cancelled', id } | null. */
export function parseDonationReturn(search, stored = null) {
  const qs = new URLSearchParams(search);
  const don = qs.get('don');
  if (don === 'merci') {
    const id = qs.get('session_id');
    return id && SESSION_ID.test(id) ? { kind: 'paid', id } : null;
  }
  if (don === 'annule') return { kind: 'cancelled', id: stored };
  return null;
}

// Retour en attente : undefined tant que l'adresse n'a pas été lue.
let pending;

// read : lit l'adresse une seule fois, puis retire `don` et `session_id` de l'adresse affichée.
function read() {
  if (pending !== undefined || typeof window === 'undefined') return;
  pending = null;
  const qs = new URLSearchParams(window.location.search);
  if (!qs.has('don')) return;
  pending = parseDonationReturn(window.location.search, takeStored());
  qs.delete('don'); qs.delete('session_id');
  const rest = qs.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
}

/** Vrai si la page vient d'être ouverte au retour de Stripe : la fenêtre de dons doit s'ouvrir. */
export function hasDonationReturn() {
  read();
  return Boolean(pending);
}

/** Renvoie le retour de Stripe une seule fois (null ensuite). */
export function takeDonationReturn() {
  read();
  const r = pending;
  pending = null;
  return r;
}
