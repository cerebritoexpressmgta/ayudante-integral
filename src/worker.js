// Worker de Ayudante Integral (Cloudflare):
//  · /api            → API (src/api.js)
//  · todo lo demás   → archivos estáticos de /public (binding ASSETS)
// /terminos y /privacidad se sirven solos desde terminos.html y privacidad.html.
import { handleApi } from './api.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname === '/api/') return handleApi(request);
    return env.ASSETS.fetch(request);
  }
};
