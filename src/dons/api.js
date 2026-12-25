// Appels de l'API des dons (server/index.mjs), même méthode que GobaiWebService.

async function call(path, options = {}) {
  const res = await fetch(`./api/dons/${path}`, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`);
  return data;
}

/** Configuration des dons : { enabled, environment, currency, minAmount }. */
export const fetchDonationConfig = (signal) => call('config', { signal });
/** Crée la page de paiement Stripe d'un don : { id, url }. Le montant est validé et fixé par le serveur. */
export const createDonationOrder = (montant) => call('commande', { method: 'POST', body: JSON.stringify({ montant }) });
/** Fait confirmer le don payé par le serveur auprès de Stripe : { ok, amount }. */
export const captureDonation = (id) => call('capture', { method: 'POST', body: JSON.stringify({ id }) });
/** Ferme la page de paiement d'un don abandonné : { ok }. */
export const cancelDonation = (id) => call('annule', { method: 'POST', body: JSON.stringify({ id }) });
