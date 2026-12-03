// ---------------------------------------------------------------
//  TUTORIALES · un video corto por pestaña, con los pasos escritos debajo.
//  Los textos base viven en el navegador; aquí se guardan los cambios del administrador
//  (video, pasos, tutoriales nuevos). Los videos subidos van al bucket público "tutoriales".
// ---------------------------------------------------------------
import { db } from './db.js';
import { ok, fallo, limpiarTexto_, nuevoId_ } from './util.js';

const BUCKET = 'tutoriales';
const MAX_VIDEO = 50 * 1024 * 1024;
const TIPOS_VIDEO = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };

export async function listarTutoriales() {
  const { data, error } = await db().from('tutoriales').select('*').order('orden').order('clave');
  if (error) { console.error('tutoriales:', error.message); return []; }   // sin migración: se muestran los textos base
  return data.map(f => ({ clave: f.clave, panel: f.panel, titulo: f.titulo, descripcion: f.descripcion, pasos: f.pasos, video: f.video_url, orden: f.orden }));
}

export async function guardarTutorial(d) {
  d = d || {};
  const clave = /^[\w-]{1,60}$/.test(String(d.clave || '')) ? String(d.clave) : 'custom-' + nuevoId_();
  const titulo = limpiarTexto_(d.titulo, 80);
  if (!titulo) fallo('Escribe el título del tutorial.');
  const video = String(d.video || '').trim();
  if (video && (!/^https:\/\/\S+$/.test(video) || video.length > 500)) fallo('El enlace del video debe empezar con https://');
  const fila = {
    clave, panel: d.panel === 'admin' ? 'admin' : 'usuario', titulo, descripcion: limpiarTexto_(d.descripcion, 200),
    pasos: limpiarTexto_(d.pasos, 3000, true), video_url: video, orden: Math.max(0, Math.min(9999, parseInt(d.orden, 10) || 0)),
    actualizado: new Date().toISOString()
  };
  ok(await db().from('tutoriales').upsert(fila));
  return { clave };
}

export async function eliminarTutorial(clave) {
  if (!/^[\w-]{1,60}$/.test(String(clave || ''))) fallo('Tutorial no válido.');
  ok(await db().from('tutoriales').delete().eq('clave', clave));
  return 'Eliminado';
}

// El navegador sube el video directo a Supabase con este permiso (hasta 50 MB)
export async function videoSubida(d) {
  const mime = String((d && d.mime) || '');
  const size = Number(d && d.size) || 0;
  if (!TIPOS_VIDEO[mime]) fallo('El video debe ser MP4, WEBM o MOV.');
  if (size <= 0 || size > MAX_VIDEO) fallo('El video pesa demasiado (máximo 50 MB). Súbelo a YouTube y pega el enlace.');
  const path = 'videos/' + Date.now() + '_' + nuevoId_() + '.' + TIPOS_VIDEO[mime];
  const r = ok(await db().storage.from(BUCKET).createSignedUploadUrl(path));
  return { path, token: r.token, url: db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
}
