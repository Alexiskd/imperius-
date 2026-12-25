// Tests du serveur : jeu gratuit servi à tous, cookie du joueur, fichiers .env, robots.txt et sitemap.xml.
import assert from 'node:assert/strict';

process.env.STRIPE_SECRET_KEY = 'sk_test_fauxpourlestests';
const realFetch = globalThis.fetch;

const { server, makeToken, checkToken, loadEnvFile } = await import('../server/index.mjs');

// lecture d'un fichier .env (Secret File Render)
{
  const { writeFileSync, mkdtempSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const f = join(mkdtempSync(join(tmpdir(), 'iu-')), '.env');
  writeFileSync(f, '# commentaire\nSTRIPE_SECRET_KEY="sk_test_abc"\nexport PRIX=12.5 # prix\nDEJA=nouveau\n');
  const env = { DEJA: 'ancien' };
  assert.ok(loadEnvFile(f, env));
  assert.deepEqual(env, { DEJA: 'ancien', STRIPE_SECRET_KEY: 'sk_test_abc', PRIX: '12.5' });
  assert.equal(loadEnvFile(f + '.absent', env), false);
}
await new Promise((r) => server.listen(0, r));
const B = `http://127.0.0.1:${server.address().port}`;
const post = (p, body) => realFetch(B + p, { method: 'POST', body: JSON.stringify(body || {}), headers: { 'Content-Type': 'application/json' } });

try {
  // Le jeu est gratuit : jeu.html est servi sans cookie (200 si le site est construit, 404 sinon), jamais de renvoi vers un achat.
  let res = await realFetch(`${B}/jeu.html`, { redirect: 'manual' });
  assert.ok([200, 404].includes(res.status));
  assert.equal(res.headers.get('location'), null);
  // Première visite : cookie signé HttpOnly d'un joueur anonyme, pour ses sauvegardes en ligne.
  const cookie = res.headers.get('set-cookie');
  assert.match(cookie, /^imperium_achat=j_[A-Za-z0-9_-]{24}\.[^;]+; Max-Age=34560000; Path=\/; HttpOnly; SameSite=Lax$/);
  const jar = cookie.split(';')[0];
  assert.ok(checkToken(decodeURIComponent(jar.slice('imperium_achat='.length))));
  // Joueur déjà connu : pas de nouveau cookie (il garde ses sauvegardes).
  res = await realFetch(`${B}/jeu.html`, { headers: { cookie: jar } });
  assert.equal(res.headers.get('set-cookie'), null);
  // Joueur venu quand le jeu était payant (cookie d'une session Stripe) : toujours reconnu.
  const SID = 'cs_test_a1B2c3D4e5F6g7H8';
  res = await realFetch(`${B}/jeu.html`, { headers: { cookie: `imperium_achat=${encodeURIComponent(makeToken(SID))}` } });
  assert.equal(res.headers.get('set-cookie'), null);
  // Cookie falsifié refusé : un nouveau joueur est créé.
  assert.ok(checkToken(makeToken(SID)));
  assert.ok(!checkToken(`${SID}.faux`));
  assert.ok(!checkToken(makeToken(SID).replace('a1B2', 'a1B3')));
  res = await realFetch(`${B}/jeu.html`, { headers: { cookie: `imperium_achat=${SID}.AAAA` } });
  assert.match(res.headers.get('set-cookie'), /^imperium_achat=j_/);
  // L'API d'achat n'existe plus.
  assert.equal((await realFetch(`${B}/api/achat/config`)).status, 404);
  assert.equal((await post('/api/achat/commande')).status, 404);
  assert.equal((await post('/api/achat/oeuf')).status, 404);

  // pas de sortie du dossier publié
  res = await realFetch(`${B}/..%2fpackage.json`);
  assert.ok([403, 404].includes(res.status));
  // robots.txt et sitemap.xml : adresse du domaine demandé
  const h = { 'x-forwarded-host': 'gobaispace.info', 'x-forwarded-proto': 'https' };
  res = await realFetch(`${B}/robots.txt`, { headers: h });
  assert.equal(res.status, 200);
  assert.match(await res.text(), /^Sitemap: https:\/\/gobaispace\.info\/sitemap\.xml$/m);
  res = await realFetch(`${B}/sitemap.xml`, { headers: { ...h, 'x-forwarded-host': 'www.exemple.fr' } });
  assert.match(res.headers.get('content-type'), /xml/);
  const map = await res.text();
  assert.match(map, /<loc>https:\/\/www\.exemple\.fr\/<\/loc>/);
  assert.ok(!map.includes('onrender.com'));
  res = await realFetch(`${B}/robots.txt`, { headers: { 'x-forwarded-host': 'mauvais hôte/<x>' } });
  assert.match(await res.text(), /Sitemap: https:\/\/gobaispace\.info\/sitemap\.xml/);
  console.log('server: ok');
} finally {
  server.close();
}
