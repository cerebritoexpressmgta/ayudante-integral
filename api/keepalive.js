// GET /api/keepalive
// Lo llama Vercel Cron una vez al día (ver vercel.json). Hace una consulta mínima a Supabase
// para que el proyecto gratuito no se pause por inactividad (7 días sin uso).
// Vercel envía "Authorization: Bearer <CRON_SECRET>"; sin ese secreto nadie más puede dispararlo.
import { timingSafeEqual } from 'node:crypto';
import { db } from '../lib/db.js';

function autorizado(req) {
  const secreto = (process.env.CRON_SECRET || '').trim();
  if (secreto.length < 16) return false;   // sin secreto configurado, el endpoint queda cerrado
  const recibido = Buffer.from(String(req.headers.authorization || ''));
  const esperado = Buffer.from('Bearer ' + secreto);
  return recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

export default async function handler(req, res) {
  if (!autorizado(req)) { res.status(401).json({ ok: false, error: 'No autorizado.' }); return; }
  try {
    const { error } = await db().from('usuarios').select('uid').limit(1);
    if (error) throw error;
    console.log('keepalive OK', new Date().toISOString());
    res.status(200).json({ ok: true, fecha: new Date().toISOString() });
  } catch (e) {
    console.error('keepalive falló:', e && e.message);
    res.status(500).json({ ok: false, error: 'No se pudo consultar Supabase.' });
  }
}
