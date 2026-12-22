import { auth, db, FieldValue } from '../../_fb.mjs';

export async function POST(request) {
  let uid;
  try {
    const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
    uid = (await auth().verifyIdToken(token)).uid;
  } catch { return Response.json({ error: 'Connexion refusée.' }, { status: 401 }); }

  const amount = Number((await request.json().catch(() => ({}))).amount);
  if (!Number.isInteger(amount) || amount < 100 || amount > 500000)
    return Response.json({ error: 'Montant invalide.' }, { status: 400 });

  const ref = db().collection('wave_recharges').doc();
  await ref.set({ uid, amount, status: 'pending', createdAt: FieldValue.serverTimestamp() });

  const site = new URL(request.url).host;
  const r = await fetch('https://api.wave.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.WAVE_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: String(amount), currency: 'XOF', client_reference: ref.id,
      success_url: `https://${site}/`, error_url: `https://${site}/`
    })
  });
  const session = await r.json().catch(() => ({}));
  if (!r.ok || !session.wave_launch_url) {
    console.error('Wave', r.status, session);
    return Response.json({ error: 'Wave a refusé la demande.' }, { status: 502 });
  }
  await ref.update({ sessionId: session.id });
  return Response.json({ wave_launch_url: session.wave_launch_url });
}
