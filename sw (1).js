// TataPay : garde l'application dans le téléphone pour qu'elle s'ouvre sans connexion.
// À placer à côté de index.html. Changez VERSION si vous modifiez ce fichier.
const VERSION = 'tatapay-hors-ligne-v1';

const FB = 'https://www.gstatic.com/firebasejs/10.12.0/';
// Indispensables : sans eux l'application ne démarre pas.
const OBLIGATOIRES = [
  './',
  FB + 'firebase-app.js',
  FB + 'firebase-auth.js',
  FB + 'firebase-firestore.js',
  FB + 'firebase-storage.js'
];
// Utiles : un échec ici n'empêche pas l'installation.
const FACULTATIFS = [
  './manifest.json',
  './icons/icon-192.png',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];
const LIBRAIRIES = ['www.gstatic.com', 'cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com',
  'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(OBLIGATOIRES.map((u) => new Request(u, { cache: 'reload' })));
    await Promise.allSettled(FACULTATIFS.map((u) => cache.add(u)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const nom of await caches.keys()) if (nom !== VERSION) await caches.delete(nom);
    await self.clients.claim();
  })());
});

// La page : internet d'abord (pour avoir la dernière version), la copie si le réseau
// est coupé ou trop lent.
async function page(requete) {
  const cache = await caches.open(VERSION);
  const reseau = fetch(requete).then(async (r) => {
    if (r.ok && !r.redirected) await cache.put('./', r.clone());
    return r;
  });
  try {
    const r = await Promise.race([
      reseau,
      new Promise((_, non) => setTimeout(() => non(new Error('lent')), 4000))
    ]);
    if (r.ok) return r;
    return (await cache.match('./')) || r;
  } catch (err) {
    return (await cache.match('./')) || reseau;
  }
}

async function librairie(requete) {
  const cache = await caches.open(VERSION);
  const copie = await cache.match(requete.url);
  if (copie) return copie;
  const r = await fetch(requete);
  if (r.ok || r.type === 'opaque') await cache.put(requete.url, r.clone());
  return r;
}

async function fichier(requete) {
  const cache = await caches.open(VERSION);
  try {
    const r = await fetch(requete);
    if (r.ok) await cache.put(requete, r.clone());
    return r;
  } catch (err) {
    const copie = await cache.match(requete);
    if (copie) return copie;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const requete = e.request;
  if (requete.method !== 'GET') return;
  const url = new URL(requete.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/')) return; // les paiements passent toujours par internet
    e.respondWith(requete.mode === 'navigate' ? page(requete) : fichier(requete));
  } else if (LIBRAIRIES.includes(url.hostname)) {
    e.respondWith(librairie(requete));
  }
  // La base de données Firebase n'est pas touchée : elle a son propre cache.
});
