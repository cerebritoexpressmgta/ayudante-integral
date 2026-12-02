// ---------------------------------------------------------------
//  SMTP vía Worker "mail-relay" (Service Binding MAIL_RELAY).
//  Nodemailer no funciona dentro de un Worker; este módulo expone la misma interfaz mínima
//  (createTransport → verify / sendMail / close) y delega el envío en mail-relay.
//  Petición: { accion: 'verificar' | 'enviar', smtp: { host, port, user, pass }, mensaje: {...} }
//  Respuesta: { ok: true } o { ok: false, mensaje }
// ---------------------------------------------------------------
import { env } from 'cloudflare:workers';

const direccion = d => (d && typeof d === 'object') ? d.address : String(d || '');

function aBase64(contenido) {
  const bytes = contenido instanceof Uint8Array ? contenido : new TextEncoder().encode(String(contenido));
  return Buffer.from(bytes).toString('base64');
}

async function llamar(cuerpo) {
  if (!env.MAIL_RELAY) throw new Error('Falta el Service Binding MAIL_RELAY en wrangler.jsonc.');
  let r;
  try {
    r = await env.MAIL_RELAY.fetch('https://mail-relay/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo)
    });
  } catch (e) {
    const err = new Error('No se pudo contactar con mail-relay: ' + (e && e.message));
    err.code = 'ECONNECTION';
    throw err;
  }
  let datos = null;
  try { datos = await r.json(); } catch (e) { /* respuesta no JSON */ }
  if (!datos || datos.ok !== true) {
    const msg = String((datos && datos.mensaje) || 'Error en mail-relay (HTTP ' + r.status + ').');
    const err = new Error(msg);
    if (/\b535\b|Invalid login|Username and Password not accepted|EAUTH/i.test(msg)) { err.code = 'EAUTH'; err.responseCode = 535; }
    throw err;
  }
}

export function createTransport({ host, port, auth }) {
  const smtp = { host, port, user: auth.user, pass: auth.pass };
  return {
    verify: () => llamar({ accion: 'verificar', smtp }),
    async sendMail(m) {
      const mensaje = {
        from: m.from && typeof m.from === 'object' ? `"${String(m.from.name).replace(/["\\\r\n]/g, '')}" <${m.from.address}>` : String(m.from || ''),
        to: m.to, subject: m.subject, text: m.text, html: m.html,
        replyTo: m.replyTo, bcc: m.bcc,
        attachments: (m.attachments || []).map(a => ({ filename: a.filename, contentType: a.contentType, base64: aBase64(a.content) }))
      };
      if (!mensaje.attachments.length) delete mensaje.attachments;
      await llamar({ accion: 'enviar', smtp, mensaje });
    },
    close() {}
  };
}
