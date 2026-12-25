// Tests des dons : retour de la page de paiement côté navigateur, et API du serveur (Stripe simulé, aucun appel réseau réel).
import assert from 'node:assert/strict';
import { parseDonationReturn, SESSION_ID } from '../src/dons/retour.js';
import { ORIGINE } from '../src/config.js';

// retour de Stripe lu dans l'adresse
const ID = 'cs_test_a1B2c3D4e5F6g7H8';
assert.deepEqual(parseDonationReturn(`?don=merci&session_id=${ID}`), { kind: 'paid', id: ID });
assert.equal(parseDonationReturn('?don=merci&session_id=cs_test_x'), null);
assert.equal(parseDonationReturn('?don=merci&session_id={CHECKOUT_SESSION_ID}'), null);
assert.deepEqual(parseDonationReturn('?don=annule', ID), { kind: 'cancelled', id: ID });
assert.deepEqual(parseDonationReturn('?don=annule'), { kind: 'cancelled', id: null });
assert.equal(parseDonationReturn('?autre=1'), null);
assert.ok(SESSION_ID.test('cs_live_' + 'a'.repeat(60)) && !SESSION_ID.test('cs_live_abc<script>'));
// mention d'origine du jeu
assert.match(ORIGINE, /recréation inspirée du jeu Caesar IV, créée à l’aide de l’IA/);

// API des dons
process.env.STRIPE_SECRET_KEY = 'sk_test_fauxpourlestests';
const realFetch = globalThis.fetch;
const calls = [];
let paid = 'paid';
globalThis.fetch = async (url, opts = {}) => {
  if (String(url).startsWith('https://api.stripe.com/')) {
    calls.push({ url: String(url), opts });
    assert.equal(opts.headers.Authorization, 'Bearer sk_test_fauxpourlestests');
    if (String(url).endsWith('/expire')) return new Response(JSON.stringify({ id: ID, status: 'expired' }), { status: 200 });
    if (opts.method === 'POST') return new Response(JSON.stringify({ id: ID, url: 'https://checkout.stripe.com/c/pay/' + ID }), { status: 200 });
    return new Response(JSON.stringify({ id: ID, payment_status: paid, amount_total: 990, metadata: { produit: 'imperium-don' } }), { status: 200 });
  }
  return realFetch(url, opts);
};
const { server, donCents } = await import('../server/index.mjs');
assert.equal(donCents('9,90'), 990);
assert.equal(donCents(10), 1000);
for (const mauvais of ['0.5', '9.999', 'abc', '', '100001', null]) assert.equal(donCents(mauvais), null);

await new Promise((r) => server.listen(0, r));
const B = `http://127.0.0.1:${server.address().port}`;
const post = (p, body) => realFetch(B + p, { method: 'POST', body: JSON.stringify(body || {}), headers: { 'Content-Type': 'application/json' } });
try {
  assert.deepEqual(await (await realFetch(`${B}/api/dons/config`)).json(), { enabled: true, environment: 'test', currency: 'EUR', minAmount: 1 });
  // montant refusé : rien n'est demandé à Stripe
  assert.equal((await post('/api/dons/commande', { montant: '0,5' })).status, 400);
  assert.equal(calls.length, 0);
  // don créé : montant fixé par le serveur, retours vers l'accueil
  let r = await (await post('/api/dons/commande', { montant: '9,90' })).json();
  assert.deepEqual(r, { id: ID, url: 'https://checkout.stripe.com/c/pay/' + ID });
  const form = new URLSearchParams(calls[0].opts.body);
  assert.equal(form.get('line_items[0][price_data][unit_amount]'), '990');
  assert.equal(form.get('submit_type'), 'donate');
  assert.match(form.get('success_url'), /\/index\.html\?don=merci&session_id=\{CHECKOUT_SESSION_ID\}$/);
  assert.match(form.get('cancel_url'), /\/index\.html\?don=annule#don$/);
  // confirmation : identifiant mal formé, don non payé, don payé
  assert.equal((await post('/api/dons/capture', { id: 'nimportequoi' })).status, 400);
  paid = 'unpaid';
  assert.equal((await post('/api/dons/capture', { id: ID })).status, 402);
  paid = 'paid';
  assert.deepEqual(await (await post('/api/dons/capture', { id: ID })).json(), { ok: true, amount: 9.9 });
  // abandon : la page de paiement est fermée
  assert.deepEqual(await (await post('/api/dons/annule', { id: ID })).json(), { ok: true });
  console.log('dons: ok');
} finally {
  server.close();
}
