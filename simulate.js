// Recharge et retrait SIMULÉS (aucun vrai argent). Actif seulement si SIMULATION_MODE=true dans Vercel.
const admin = require('firebase-admin');

if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
}
const db = admin.firestore();

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });
  if (String(process.env.SIMULATION_MODE || '').trim().toLowerCase() !== 'true') {
    return res.status(503).json({ error: 'Mode simulation désactivé sur le serveur' });
  }

  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'Non autorisé' });
  let uid;
  try { uid = (await admin.auth().verifyIdToken(h.slice(7).trim())).uid; }
  catch (e) { return res.status(401).json({ error: 'Session invalide, reconnectez-vous' }); }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const amount = parseInt(body.amount, 10);
  if (!Number.isInteger(amount) || amount < 100 || amount > 100000) {
    return res.status(400).json({ error: 'Montant invalide (100 à 100 000 FCFA)' });
  }

  const op = (req.query && req.query.op) || '';
  const userRef = db.collection('users').doc(uid);
  const ref = 'SIM-' + Date.now().toString(36).toUpperCase();
  const FV = admin.firestore.FieldValue;

  try {
    if (op === 'recharge') {
      await db.runTransaction(async (t) => {
        const snap = await t.get(userRef);
        if (!snap.exists) throw Object.assign(new Error('Utilisateur introuvable'), { http: 404 });
        t.update(userRef, { balance: FV.increment(amount) });
        t.set(userRef.collection('history').doc(ref), {
          type: 'recharge', label: 'Recharge simulée', amount, ref, simulated: true, ts: FV.serverTimestamp()
        });
      });
      return res.json({ success: true, ref, simulated: true });
    }

    if (op === 'withdraw') {
      await db.runTransaction(async (t) => {
        const snap = await t.get(userRef);
        if (!snap.exists) throw Object.assign(new Error('Utilisateur introuvable'), { http: 404 });
        if ((snap.data().balance || 0) < amount) throw Object.assign(new Error('Solde insuffisant'), { http: 400 });
        t.update(userRef, { balance: FV.increment(-amount) });
        t.set(userRef.collection('history').doc(ref), {
          type: 'withdraw', label: 'Retrait simulé — ' + String(body.phone || ''), amount: -amount, ref, simulated: true, ts: FV.serverTimestamp()
        });
      });
      return res.json({ success: true, ref, simulated: true, message: 'Retrait simulé' });
    }

    return res.status(400).json({ error: 'Opération inconnue' });
  } catch (e) {
    return res.status(e.http || 500).json({ error: e.message });
  }
};
