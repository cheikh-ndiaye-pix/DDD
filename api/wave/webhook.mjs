import crypto from 'node:crypto';
import { db, FieldValue } from '../_fb.mjs';

function valid(raw, header, secret) {
  const parts = (header || '').split(',').map(p => p.trim().split('='));
  const t = parts.find(p => p[0] === 't')?.[1];
  if (!secret || !t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  return parts.some(([k, v]) => k === 'v1' && v?.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(v), Buffer.from(expected)));
}

export async function POST(request) {
  const raw = await request.text();
  if (!valid(raw, request.headers.get('x-wave-signature'), process.env.WAVE_WEBHOOK_SECRET))
    return new Response('Signature invalide', { status: 401 });

  const event = JSON.parse(raw);
  const s = event.data || {};
  if (event.type !== 'checkout.session.completed' || s.payment_status !== 'succeeded' || !s.client_reference)
    return new Response('Ignoré');

  const ref = db().collection('wave_recharges').doc(s.client_reference);
  await db().runTransaction(async tx => {
    const snap = await tx.get(ref);
    const d = snap.data();
    // Déjà crédité, inconnu ou montant différent : on ne fait rien.
    if (!d || d.status !== 'pending' || Number(s.amount) !== d.amount || s.currency !== 'XOF') return;
    const user = db().collection('users').doc(d.uid);
    tx.update(user, { balance: FieldValue.increment(d.amount) });
    tx.set(user.collection('history').doc(), {
      type: 'recharge', label: 'Recharge Wave', amount: d.amount, ts: FieldValue.serverTimestamp()
    });
    tx.update(ref, { status: 'paid', transactionId: s.transaction_id || '', paidAt: FieldValue.serverTimestamp() });
  });
  return new Response('OK');
}
