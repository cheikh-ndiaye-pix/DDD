// ════════════════════════════════════════════════════════════════════════
// ── ÉTAPE 1 SÉCURITÉ : /api/tickets/pay ──
// Le SERVEUR débite le passager et crédite le transporteur. Le téléphone ne fait
// plus aucune écriture de solde pour un ticket payé par portefeuille.
//
// À coller dans index.js, avec le BLOC B de Wave (juste avant « // ── VERCEL : on exporte… »).
// Utilise les mêmes outils que tes autres routes : verifyToken, limiter, admin, crypto.
// Ensuite, dans index.html : const SERVER_MONEY = true;
//
// Modèle : tickets à 0 % → le transporteur reçoit 100 % du prix.
// ════════════════════════════════════════════════════════════════════════
const TICKET_COMMISSION_RATE = 0;                       // 0 % sur les tickets
const calcTicketCommission = (p) => Math.round(p * TICKET_COMMISSION_RATE);
const txt = (v, n = 80) => String(v == null ? '' : v).slice(0, n);

app.post('/api/tickets/pay', verifyToken, limiter, async (req, res) => {
  const b = req.body || {};
  const ticketId  = String(b.ticketId || '');
  const paxUid    = String(b.paxUid || '');
  const price     = Number(b.price);
  const pendingId = b.pendingId ? String(b.pendingId) : null;
  const tb        = (b.ticketBase && typeof b.ticketBase === 'object') ? b.ticketBase : {};

  if (!/^[A-Za-z0-9]{10,40}$/.test(ticketId)) return res.status(400).json({ error: 'Identifiant de ticket invalide' });
  if (!/^[A-Za-z0-9]{10,128}$/.test(paxUid))  return res.status(400).json({ error: 'Passager invalide' });
  if (!Number.isInteger(price) || price < 50 || price > 50000) return res.status(400).json({ error: 'Prix invalide' });
  if (paxUid === req.uid) return res.status(400).json({ error: 'Auto-paiement interdit' });
  if (pendingId && !/^[A-Za-z0-9]{10,40}$/.test(pendingId)) return res.status(400).json({ error: 'Demande invalide' });

  const fdb = admin.firestore();
  const FV  = admin.firestore.FieldValue;
  const recvRef = fdb.collection('users').doc(req.uid);
  const paxRef  = fdb.collection('users').doc(paxUid);
  const tkRef   = fdb.collection('tickets').doc(ticketId);
  const paxTkRef   = paxRef.collection('tickets').doc(ticketId);
  const paxHistRef = paxRef.collection('history').doc('ticket-' + ticketId);

  try {
    // Prix officiel du trajet, si le receveur l'a enregistré (le passager ne peut pas le tricher)
    let officialPrice = null;
    if (tb.to) {
      const ds = await recvRef.collection('destinations').where('to', '==', txt(tb.to)).limit(5).get();
      ds.forEach(d => {
        const x = d.data();
        if (x.price && (tb.section == null || Number(x.section) === Number(tb.section)) && (!tb.from || tb.from === '—' || x.from === tb.from)) officialPrice = Number(x.price);
      });
    }

    const out = await fdb.runTransaction(async (t) => {
      const existing = await t.get(tkRef);
      if (existing.exists) {                                  // ticket déjà traité : jamais de double débit
        return { already: true, commission: existing.data().commission || 0 };
      }
      const [rSnap, pSnap] = await Promise.all([t.get(recvRef), t.get(paxRef)]);
      if (!rSnap.exists || !pSnap.exists) throw Object.assign(new Error('Compte introuvable'), { http: 404 });
      const recv = rSnap.data(), pax = pSnap.data();

      if (recv.role !== 'receiver') throw Object.assign(new Error('Seul un receveur peut encaisser'), { http: 403 });
      if (['suspended', 'rejected', 'pending'].includes(recv.status)) throw Object.assign(new Error('Compte receveur non actif'), { http: 403 });
      if (['suspended', 'rejected'].includes(pax.status)) throw Object.assign(new Error('Compte passager suspendu'), { http: 403 });

      // Demande du passager : elle doit viser CE receveur et CE passager
      if (pendingId) {
        const pendRef = fdb.collection('pending').doc(pendingId);
        const pend = await t.get(pendRef);
        if (pend.exists) {
          const p = pend.data();
          if (p.busUid !== req.uid || p.passengerUid !== paxUid) throw Object.assign(new Error('Demande non valide pour ce receveur'), { http: 403 });
          if (Number(p.price) !== price) throw Object.assign(new Error('Prix différent de la demande'), { http: 400 });
        }
        t.delete(pendRef);
      }
      if (officialPrice != null && officialPrice !== price) {
        throw Object.assign(new Error('Prix différent du tarif du trajet'), { http: 400 });
      }
      if ((pax.balance || 0) < price) throw Object.assign(new Error("Le passager n'a pas assez."), { http: 402 });

      const commission = calcTicketCommission(price);        // 0
      const toRecv = price - commission;
      const ts = FV.serverTimestamp();

      // Ticket reconstruit par le serveur : on ne garde du téléphone que le texte du trajet
      const ticket = {
        payMode: 'wallet', method: 'wallet',
        busId: recv.walletId || '', busUid: req.uid,
        gie: recv.gie || '', vehicle: recv.vehicle || '', ligne: recv.ligne || '', zone: recv.zone || '',
        from: txt(tb.from || '—'), to: txt(tb.to || '—'), section: Number(tb.section) || 0,
        price, commission,
        passengerId: pax.walletId || '', passengerUid: paxUid, passenger: pax.name || '',
        date: txt(tb.date, 20), time: txt(tb.time, 20), sn: txt(tb.sn, 40),
        ts
      };

      t.update(paxRef,  { balance: FV.increment(-price) });
      t.update(recvRef, { balance: FV.increment(toRecv), today: FV.increment(price), count: FV.increment(1) });
      t.set(tkRef, ticket);
      t.set(paxTkRef, { ...ticket, ticketId });
      t.set(paxHistRef, { type: 'ticket', label: `Ticket ${ticket.gie}/${ticket.vehicle} → ${ticket.to}`, amount: -price, ts });
      t.set(fdb.collection('ledger').doc('ticket-' + ticketId), {
        type: 'ticket', ticketId, payerUid: paxUid, receiverUid: req.uid,
        gross: price, commission, net: toRecv, rate: TICKET_COMMISSION_RATE, currency: 'XOF', createdAt: ts
      });
      t.set(fdb.collection('notifications').doc(), {
        toUid: paxUid, type: 'ticket_validated', passenger: pax.name || '', read: false, ts
      });
      return { already: false, commission };
    });

    return res.json({ success: true, id: ticketId, commission: out.commission, already: out.already });
  } catch (e) {
    if (e.http) return res.status(e.http).json({ error: e.message });
    console.error('❌ /api/tickets/pay :', e);
    return res.status(500).json({ error: 'Erreur serveur, vérifiez votre historique avant de réessayer.' });
  }
});
