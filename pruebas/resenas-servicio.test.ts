/**
 * Prueba de las reseñas de servicio (v0.51): solo con enlace, nada se
 * publica sin aprobación, una por enlace, «Eliminar» borra todo.
 */
import assert from "node:assert/strict";
import type { AlmacenBinario } from "../core/tipos";
import { esPagina, siguienteCompleto, sinValidadores } from "../core/borde";
import { crearPanel } from "../modulos/panel/index";
import type { EnvPanel } from "../modulos/panel/config";
import { crearResenasServicio, estrellasTexto, leerPublicasServicio, mesResena, valorCampo } from "../modulos/resenas-servicio/index";

let pasaron = 0;
async function prueba(nombre: string, fn: () => Promise<void> | void) {
  await fn();
  pasaron++;
  console.log("  ok —", nombre);
}

function kvMemoria() {
  const datos = new Map<string, string>();
  const kv: AlmacenBinario = {
    get: async (k) => datos.get(k) ?? null,
    put: async (k, v) => void datos.set(k, typeof v === "string" ? v : "[binario]"),
    delete: async (k) => void datos.delete(k),
    list: async (o) => ({ keys: [...datos.keys()].filter((k) => k.startsWith(o?.prefix ?? "")).map((name) => ({ name })) }),
    getWithMetadata: async () => ({ value: null, metadata: null }),
  };
  return { kv, datos };
}

const resenas = crearResenasServicio({ nombreSitio: "Novalis", urlPublica: "https://novalis.cl/", enlaceGoogle: () => "https://g.page/r/abc/review" });
const panel = crearPanel({ nombreSitio: "Novalis", resenasServicio: resenas });
const PEPPER = "pepper-de-prueba-0123456789abcdef";
const TOKEN_INSTALACION = "instalar-0123456789";

function entorno() {
  const { kv, datos } = kvMemoria();
  const env: EnvPanel = { REVIEWS_KV: kv, ADMIN_PEPPER: PEPPER, ADMIN_SETUP_TOKEN: TOKEN_INSTALACION };
  return { env, datos };
}

let ip = 0;
function req(ruta: string, o: { cuerpo?: unknown; cookie?: string; origen?: string } = {}) {
  const h: Record<string, string> = { Origin: o.origen ?? "https://novalis.cl", "CF-Connecting-IP": `10.2.0.${++ip % 250}` };
  if (o.cookie) h.Cookie = o.cookie;
  if (o.cuerpo !== undefined) h["Content-Type"] = "application/json";
  return new Request("https://novalis.cl" + ruta, { method: o.cuerpo !== undefined ? "POST" : "GET", headers: h, body: o.cuerpo !== undefined ? JSON.stringify(o.cuerpo) : undefined });
}
const json = async (r: Response) => (await r.json()) as Record<string, any>;

async function entrar(env: EnvPanel): Promise<string> {
  await panel.instalar.onRequestPost({ env, request: req("/api/admin/instalar", { cuerpo: { usuario: "christian", derivado: "a".repeat(64), claveInstalacion: TOKEN_INSTALACION } }) });
  const r = await panel.entrar.onRequestPost({ env, request: req("/api/admin/entrar", { cuerpo: { usuario: "christian", derivado: "a".repeat(64) } }) });
  const c = (r.headers.get("Set-Cookie") ?? "").match(/mc_sesion=[^;]+/);
  return c ? c[0] : "";
}

const admin = (env: EnvPanel, cookie: string, cuerpo?: unknown) =>
  cuerpo === undefined
    ? panel.resenasServicio.onRequestGet({ env, request: req("/api/admin/resenas-servicio", { cookie }) })
    : panel.resenasServicio.onRequestPost({ env, request: req("/api/admin/resenas-servicio", { cookie, cuerpo }) });

function partes(enlace: string) {
  const u = new URL(enlace);
  return { i: u.searchParams.get("i") ?? "", t: u.searchParams.get("t") ?? "" };
}

const RESENA = { estrellas: 5, texto: "Me ayudaron desde el logo hasta la tienda.", nombre: "Camila R.", negocio: "Dulce Ñuñoa", acepta: true };

async function run() {
  console.log("Reseñas de servicio:");

  await prueba("textos del borde: mes, estrellas y campos", () => {
    assert.equal(mesResena("2026-11-29T12:00:00Z"), "noviembre 2026");
    assert.equal(mesResena("basura"), "");
    assert.equal(estrellasTexto(4), "★★★★☆");
    const r = { nombre: "Ana", negocio: "", estrellas: 3, texto: "<b>hola</b>", fecha: "2026-01-05T00:00:00Z" };
    assert.equal(valorCampo(r, "texto"), "<b>hola</b>", "va como texto: el borde lo inserta con html:false");
    assert.equal(valorCampo(r, "negocio"), "");
    assert.equal(valorCampo(r, "respuesta"), "");
    assert.equal(valorCampo(r, "fecha"), "enero 2026");
    assert.equal(valorCampo(r, "otra"), "");
  });

  await prueba("borde sin 304: pide la página completa y quita el ETag", async () => {
    let vista: Request | undefined;
    const next = async (r?: Request) => {
      vista = r;
      return new Response("<p>hola</p>", { headers: { "Content-Type": "text/html", ETag: '"abc"', "Last-Modified": "x" } });
    };
    const pedido = new Request("https://novalis.cl/resenas/", { headers: { "If-None-Match": '"abc"', "If-Modified-Since": "x", Accept: "text/html" } });
    const res = sinValidadores(await siguienteCompleto(pedido, next));
    assert.ok(vista && !vista.headers.has("If-None-Match") && !vista.headers.has("If-Modified-Since"), "sin preguntas de caché");
    assert.equal(vista!.headers.get("Accept"), "text/html", "lo demás se mantiene");
    assert.equal(res.headers.get("ETag"), null);
    assert.equal(res.headers.get("Last-Modified"), null);
    assert.equal(await res.text(), "<p>hola</p>");
    vista = undefined;
    await siguienteCompleto(new Request("https://novalis.cl/"), next);
    assert.equal(vista, undefined, "sin preguntas: pasa tal cual");
    assert.ok(esPagina("/") && esPagina("/resenas/") && esPagina("/terminos") && esPagina("/a.html"));
    assert.ok(!esPagina("/_astro/x.css") && !esPagina("/img/a.webp") && !esPagina("/favicon.ico"));
  });

  await prueba("el panel exige sesión", async () => {
    const { env } = entorno();
    assert.equal((await admin(env, "")).status, 401);
    assert.equal((await admin(env, "", { accion: "invitar", cliente: "Ana" })).status, 401);
  });

  await prueba("invitar: valida, crea enlace (sin correo también) y simula el correo sin Resend", async () => {
    const { env } = entorno();
    const cookie = await entrar(env);
    let r = await admin(env, cookie, { accion: "invitar", cliente: "A", correo: "malo" });
    assert.equal(r.status, 400);
    const d = await json(r);
    assert.ok(d.errores.cliente && d.errores.correo);
    r = await admin(env, cookie, { accion: "invitar", cliente: "Camila Rojas Díaz", correo: "", proyecto: "Sitio web" });
    const sin = await json(r);
    assert.equal(sin.correo, "sin-correo");
    assert.match(sin.enlace, /^https:\/\/novalis\.cl\/resena\/\?i=[a-z0-9]{12}&t=[a-f0-9]{32}$/);
    r = await admin(env, cookie, { accion: "invitar", cliente: "Jorge M", correo: "jorge@taller.cl" });
    assert.equal((await json(r)).correo, "simulado");
    const lista = await json(await admin(env, cookie));
    assert.equal(lista.esperando.length, 2, "dos enlaces esperando respuesta");
    assert.equal(lista.total, 0);
  });

  await prueba("formulario: enlace malo o ajeno no sirve; el bueno saluda y sugiere nombre", async () => {
    const { env } = entorno();
    const cookie = await entrar(env);
    const { enlace } = await json(await admin(env, cookie, { accion: "invitar", cliente: "Camila Rojas Díaz", proyecto: "Sitio web" }));
    const { i, t } = partes(enlace);
    assert.equal((await resenas.formulario.onRequestGet({ env, request: req(`/api/resenas?i=${i}&t=xyz`) })).status, 400);
    assert.equal((await resenas.formulario.onRequestGet({ env, request: req(`/api/resenas?i=${i}&t=${"0".repeat(32)}`) })).status, 403);
    const d = await json(await resenas.formulario.onRequestGet({ env, request: req(`/api/resenas?i=${i}&t=${t}`) }));
    assert.equal(d.cliente, "Camila");
    assert.equal(d.proyecto, "Sitio web");
    assert.equal(d.nombreSugerido, "Camila R.");
    assert.equal(d.hecha, false);
  });

  await prueba("enviar: casilla obligatoria, validación, otro origen no; una por enlace", async () => {
    const { env } = entorno();
    const cookie = await entrar(env);
    const { enlace } = await json(await admin(env, cookie, { accion: "invitar", cliente: "Camila Rojas" }));
    const { i, t } = partes(enlace);
    const post = (cuerpo: unknown, origen?: string) => resenas.formulario.onRequestPost({ env, request: req("/api/resenas", { cuerpo, origen }) });
    assert.equal((await post({ i, t, ...RESENA }, "https://otro.cl")).status, 403);
    let r = await post({ i, t, ...RESENA, acepta: false });
    assert.equal(r.status, 400);
    assert.ok((await json(r)).errores.acepta);
    r = await post({ i, t, ...RESENA, estrellas: 7, texto: "corto", nombre: "" });
    const e = (await json(r)).errores;
    assert.ok(e.estrellas && e.texto && e.nombre);
    r = await post({ i, t, ...RESENA });
    assert.equal(r.status, 200);
    assert.equal((await json(r)).google, "https://g.page/r/abc/review", "ofrece dejarla en Google");
    assert.equal((await post({ i, t, ...RESENA })).status, 409, "una por enlace");
    const g = await json(await resenas.formulario.onRequestGet({ env, request: req(`/api/resenas?i=${i}&t=${t}`) }));
    assert.equal(g.hecha, true);
  });

  await prueba("moderar: pendiente no se publica; aprobar, responder, despublicar", async () => {
    const { env } = entorno();
    const cookie = await entrar(env);
    const { enlace } = await json(await admin(env, cookie, { accion: "invitar", cliente: "Camila Rojas", correo: "c@d.cl", proyecto: "Tienda" }));
    const { i, t } = partes(enlace);
    await resenas.formulario.onRequestPost({ env, request: req("/api/resenas", { cuerpo: { i, t, ...RESENA } }) });
    assert.equal(await leerPublicasServicio(env.REVIEWS_KV), null, "pendiente: no se publica");
    const lista = await json(await admin(env, cookie));
    assert.equal(lista.pendientes, 1);
    assert.equal(lista.esperando.length, 0, "ya respondió: deja de esperar");
    assert.equal(lista.resenas[0].correo, "c@d.cl", "el panel ve el correo");
    await admin(env, cookie, { accion: "aprobar", id: i });
    let pub = await leerPublicasServicio(env.REVIEWS_KV);
    assert.equal(pub?.total, 1);
    assert.equal(pub?.resenas[0].nombre, "Camila R.");
    assert.ok(!("correo" in pub!.resenas[0]) && !("proyecto" in pub!.resenas[0]), "ni correo ni proyecto en lo público");
    await admin(env, cookie, { accion: "responder", id: i, texto: "¡Gracias!" });
    pub = await leerPublicasServicio(env.REVIEWS_KV);
    assert.equal(pub?.resenas[0].respuesta, "¡Gracias!");
    await admin(env, cookie, { accion: "rechazar", id: i });
    assert.equal(await leerPublicasServicio(env.REVIEWS_KV), null, "despublicada");
  });

  await prueba("editar (v0.55): corrige nombre, negocio y texto; estrellas intactas; guarda el original sin publicarlo", async () => {
    const { env } = entorno();
    const cookie = await entrar(env);
    const { enlace } = await json(await admin(env, cookie, { accion: "invitar", cliente: "Paola Castro" }));
    const { i, t } = partes(enlace);
    await resenas.formulario.onRequestPost({ env, request: req("/api/resenas", { cuerpo: { i, t, ...RESENA } }) });
    await admin(env, cookie, { accion: "aprobar", id: i });
    const malo = await admin(env, cookie, { accion: "editar", id: i, nombre: "P", negocio: "", texto: "corto" });
    assert.equal(malo.status, 400);
    const e = await json(malo);
    assert.ok(e.errores.nombre && e.errores.texto);
    const r = await admin(env, cookie, { accion: "editar", id: i, nombre: " Paola  C. ", negocio: "Muebles Taller Crea", texto: "Me encantó mi sitio, me sirvió para captar más clientes.", estrellas: 1 });
    assert.equal(r.status, 200);
    const pub = await leerPublicasServicio(env.REVIEWS_KV);
    assert.equal(pub?.resenas[0].nombre, "Paola C.");
    assert.equal(pub?.resenas[0].negocio, "Muebles Taller Crea");
    assert.equal(pub?.resenas[0].texto, "Me encantó mi sitio, me sirvió para captar más clientes.");
    assert.equal(pub?.resenas[0].estrellas, RESENA.estrellas, "las estrellas no se tocan");
    assert.ok(!("original" in pub!.resenas[0]) && !("editada" in pub!.resenas[0]), "nada de la edición en lo público");
    const guardada = JSON.parse((await env.REVIEWS_KV!.get(`rserv:r:${i}`))!);
    assert.equal(guardada.original.texto, RESENA.texto, "el texto del cliente queda de respaldo");
    await admin(env, cookie, { accion: "editar", id: i, nombre: "Paola C.", negocio: "Muebles Taller Crea", texto: "Otra corrección más del texto." });
    const otra = JSON.parse((await env.REVIEWS_KV!.get(`rserv:r:${i}`))!);
    assert.equal(otra.original.texto, RESENA.texto, "el respaldo es siempre el primero");
  });

  await prueba("eliminar (retiro): borra la reseña y el enlace", async () => {
    const { env, datos } = entorno();
    const cookie = await entrar(env);
    const { enlace } = await json(await admin(env, cookie, { accion: "invitar", cliente: "Camila Rojas" }));
    const { i, t } = partes(enlace);
    await resenas.formulario.onRequestPost({ env, request: req("/api/resenas", { cuerpo: { i, t, ...RESENA } }) });
    await admin(env, cookie, { accion: "aprobar", id: i });
    assert.equal((await admin(env, cookie, { accion: "eliminar", id: i })).status, 200);
    assert.ok(![...datos.keys()].some((k) => k.includes(i)), "no queda nada con ese id");
    assert.equal(await leerPublicasServicio(env.REVIEWS_KV), null);
    assert.equal((await resenas.formulario.onRequestGet({ env, request: req(`/api/resenas?i=${i}&t=${t}`) })).status, 403, "el enlace ya no sirve");
    assert.equal((await admin(env, cookie, { accion: "eliminar", id: i })).status, 404);
    assert.equal((await admin(env, cookie, { accion: "aprobar", id: "../../x" })).status, 400);
  });

  await prueba("borrar un enlace sin respuesta", async () => {
    const { env } = entorno();
    const cookie = await entrar(env);
    const { enlace } = await json(await admin(env, cookie, { accion: "invitar", cliente: "Jorge Muñoz" }));
    const { i, t } = partes(enlace);
    await admin(env, cookie, { accion: "borrar-invitacion", id: i });
    assert.equal((await json(await admin(env, cookie))).esperando.length, 0);
    assert.equal((await resenas.formulario.onRequestGet({ env, request: req(`/api/resenas?i=${i}&t=${t}`) })).status, 403);
  });

  console.log(`\n${pasaron} pruebas pasaron.`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
