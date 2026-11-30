/**
 * Ayudas para los middlewares que cambian páginas estáticas en el borde
 * (contenido editado, reseñas).
 *
 * El problema que resuelven: Cloudflare Pages responde a un archivo estático
 * con su ETag. Si el navegador ya lo tenía, pregunta "¿cambió?" (If-None-Match)
 * y Pages contesta 304 sin cuerpo, porque el ARCHIVO no cambió. El visitante
 * ve su copia vieja: sin el texto editado ni la reseña recién aprobada hasta
 * el próximo despliegue. Por eso, en una página que se va a reescribir:
 *   1) se le pide el archivo a Pages sin esa pregunta (siempre 200 con cuerpo), y
 *   2) la respuesta reescrita sale sin ETag ni Last-Modified.
 */
type Siguiente = (entrada?: Request) => Promise<Response>;

/** Pide la página sin If-None-Match / If-Modified-Since (nunca vuelve 304). */
export function siguienteCompleto(request: Request, next: Siguiente): Promise<Response> {
  if (!request.headers.has("If-None-Match") && !request.headers.has("If-Modified-Since")) return next();
  const h = new Headers(request.headers);
  h.delete("If-None-Match");
  h.delete("If-Modified-Since");
  return next(new Request(request, { headers: h }));
}

/** La misma respuesta sin ETag ni Last-Modified (su contenido ya no es el del archivo). */
export function sinValidadores(res: Response): Response {
  if (!res.headers.has("ETag") && !res.headers.has("Last-Modified")) return res;
  const r = new Response(res.body, res);
  r.headers.delete("ETag");
  r.headers.delete("Last-Modified");
  return r;
}

/** ¿La ruta es una página (no un archivo como .css, .js o .webp)? */
export const esPagina = (ruta: string) => !/\.[a-z0-9]{1,8}$/i.test(ruta) || /\.html?$/i.test(ruta);
