/**
 * Reseñas de servicio: invitar desde el panel, el formulario público y el
 * resumen que lee el sitio.
 *
 *   // src/servidor/resenas.ts
 *   export const resenas = crearResenasServicio({ nombreSitio, urlPublica });
 *   // functions/api/resenas.ts
 *   export const { onRequestGet, onRequestPost } = resenas.formulario;
 *
 * El panel (crearPanel({ resenasServicio: resenas })) invita y modera.
 */
import { enviarCorreo, sendNotificationEmail } from "../../core/correo";
import { compararSeguro } from "../../core/cripto";
import { checkRateLimit, getClientIp, isSameOrigin, jsonResponse } from "../../core/seguridad";
import type { EnvBase } from "../../core/tipos";
import { normalizeInput } from "../../core/validar";
import { nombreCorto } from "../resenas/servidor";
import {
  CLAVE_INV,
  guardarResenaServicio,
  ID_VALIDO_RS,
  type InvitacionServicio,
  leerInvitacion,
  leerPublicasServicio,
  leerResenaServicio,
  type ResumenServicio,
  TOKEN_VALIDO_RS,
} from "./almacen";
import { type ConfigResenasServicio, LIMITES_RESENA_SERVICIO as L } from "./config";
import { correoAvisoServicio, correoInvitacionServicio } from "./correo";

const TAMANO_MAXIMO = 16 * 1024;
const CORREO = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,}$/i;

function aleatorio(bytes: number): Uint8Array {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return b;
}
const nuevoToken = () => [...aleatorio(16)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** 12 letras y números: no se puede adivinar una invitación ajena. */
const nuevoId = () => [...aleatorio(12)].map((x) => "abcdefghijkmnpqrstuvwxyz23456789"[x % 32]).join("");

/** Texto de una línea: sin saltos ni espacios de más. */
export const linea = (v: unknown, max: number) => normalizeInput(String(v ?? "")).trim().replace(/\s+/g, " ").slice(0, max);
/** Texto largo: con saltos de línea, máximo uno en blanco seguido. */
export const parrafo = (v: unknown) =>
  normalizeInput(String(v ?? ""), { allowNewlines: true }).replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

export function crearResenasServicio(config: ConfigResenasServicio) {
  const ruta = config.rutaFormulario ?? "/resena/";
  const segundosEnlace = (config.diasEnlace ?? 180) * 86400;
  const enlaceDe = (inv: { id: string; token: string }) =>
    `${config.urlPublica.replace(/\/$/, "")}${ruta}?i=${inv.id}&t=${inv.token}`;

  async function enlaceGoogle(env: EnvBase): Promise<string> {
    try {
      const g = typeof config.enlaceGoogle === "function" ? await config.enlaceGoogle(env) : config.enlaceGoogle;
      return typeof g === "string" && /^https:\/\/[^\s"<>]+$/.test(g) ? g : "";
    } catch {
      return "";
    }
  }

  /**
   * Crea la invitación (lo llama el panel). Con correo, además se lo manda.
   * Siempre devuelve el enlace, para mandarlo también por WhatsApp.
   */
  async function invitar(
    env: EnvBase,
    datos: { cliente: unknown; correo: unknown; proyecto: unknown }
  ): Promise<{ ok: true; id: string; enlace: string; correo: "enviado" | "simulado" | "sin-correo" | "fallo" } | { ok: false; message: string; errores?: Record<string, string> }> {
    const kv = env.REVIEWS_KV;
    if (!kv) return { ok: false, message: "Falta el almacenamiento (KV) en Cloudflare." };
    const cliente = linea(datos.cliente, L.cliente);
    const correo = linea(datos.correo, 254).toLowerCase();
    const proyecto = linea(datos.proyecto, L.proyecto);
    const errores: Record<string, string> = {};
    if (cliente.length < 2) errores.cliente = "Escribe el nombre del cliente.";
    if (correo && !CORREO.test(correo)) errores.correo = "Revisa el correo.";
    if (Object.keys(errores).length) return { ok: false, message: "Revisa lo marcado.", errores };
    const inv: InvitacionServicio = { id: nuevoId(), cliente, correo, proyecto, token: nuevoToken(), fecha: new Date().toISOString() };
    await kv.put(CLAVE_INV(inv.id), JSON.stringify(inv), { expirationTtl: segundosEnlace });
    const enlace = enlaceDe(inv);
    if (!correo) return { ok: true, id: inv.id, enlace, correo: "sin-correo" };
    const r = await enviarCorreo(env, {
      para: correo,
      subject: `¿Cómo te fue con ${config.nombreSitio}?`,
      html: correoInvitacionServicio(config, { nombre: cliente.split(" ")[0], proyecto, enlace }),
      remitentePorDefecto: config.remitentePorDefecto,
    });
    return { ok: true, id: inv.id, enlace, correo: r.sent ? "enviado" : r.simulated ? "simulado" : "fallo" };
  }

  /** ¿El enlace sirve? Devuelve la invitación o la respuesta de error. */
  async function validarEnlace(env: EnvBase, id: unknown, token: unknown): Promise<InvitacionServicio | Response> {
    const kv = env.REVIEWS_KV;
    if (!kv) return jsonResponse(503, { message: "Las reseñas no están disponibles ahora." });
    if (typeof id !== "string" || !ID_VALIDO_RS.test(id) || typeof token !== "string" || !TOKEN_VALIDO_RS.test(token)) {
      return jsonResponse(400, { message: "El enlace no es válido. Revisa que lo hayas copiado completo." });
    }
    const inv = await leerInvitacion(kv, id);
    if (!inv || !compararSeguro(inv.token, token)) return jsonResponse(403, { message: "Este enlace no es válido o ya venció." });
    return inv;
  }

  const formulario = {
    /** GET /api/resenas?i=<id>&t=<código>: datos para saludar y si ya opinó. */
    onRequestGet: async ({ request, env }: { request: Request; env: EnvBase }): Promise<Response> => {
      const url = new URL(request.url);
      const inv = await validarEnlace(env, url.searchParams.get("i"), url.searchParams.get("t"));
      if (inv instanceof Response) return inv;
      const hecha = Boolean(await leerResenaServicio(env.REVIEWS_KV!, inv.id));
      return jsonResponse(200, {
        nombreSitio: config.nombreSitio,
        cliente: inv.cliente.split(" ")[0],
        proyecto: inv.proyecto,
        nombreSugerido: nombreCorto(inv.cliente),
        hecha,
        ...(hecha ? { google: await enlaceGoogle(env) } : {}),
      });
    },
    /** POST /api/resenas { i, t, nombre, negocio, estrellas, texto, acepta } */
    onRequestPost: async ({ request, env }: { request: Request; env: EnvBase }): Promise<Response> => {
      if (!isSameOrigin(request)) return jsonResponse(403, { message: "Origen no permitido." });
      const kv = env.REVIEWS_KV;
      const crudo = await request.text();
      if (crudo.length > TAMANO_MAXIMO) return jsonResponse(413, { message: "El texto es demasiado largo." });
      let c: Record<string, unknown>;
      try {
        c = JSON.parse(crudo || "{}");
      } catch {
        return jsonResponse(400, { message: "Solicitud inválida." });
      }
      const inv = await validarEnlace(env, c.i, c.t);
      if (inv instanceof Response) return inv;
      // v0.54: el límite va después de validar el enlace: sin uno real no se gasta KV.
      if (kv && !(await checkRateLimit(kv, `rserv:limite:${getClientIp(request)}`, 10, 3600))) {
        return jsonResponse(429, { message: "Demasiados intentos. Prueba de nuevo en un rato." });
      }
      if (await leerResenaServicio(kv!, inv.id)) return jsonResponse(409, { message: "Ya recibimos tu reseña. ¡Gracias!" });

      const nombre = linea(c.nombre, 200);
      const negocio = linea(c.negocio, 200);
      const estrellas = Number(c.estrellas);
      const texto = parrafo(c.texto);
      const errores: Record<string, string> = {};
      if (!Number.isInteger(estrellas) || estrellas < 1 || estrellas > 5) errores.estrellas = "Elige de 1 a 5 estrellas.";
      if (texto.length < 10) errores.texto = "Cuéntanos un poco más (al menos 10 caracteres).";
      else if (texto.length > L.texto) errores.texto = `Máximo ${L.texto} caracteres.`;
      if (nombre.length < 2 || nombre.length > L.nombre) errores.nombre = `Escribe tu nombre (de 2 a ${L.nombre} caracteres).`;
      if (negocio.length > L.negocio) errores.negocio = `Máximo ${L.negocio} caracteres.`;
      if (c.acepta !== true) errores.acepta = "Necesitamos tu autorización para publicarla.";
      if (Object.keys(errores).length) return jsonResponse(400, { message: "Revisa lo marcado.", errores });

      await guardarResenaServicio(kv!, {
        id: inv.id,
        nombre,
        negocio,
        estrellas,
        texto,
        proyecto: inv.proyecto,
        correo: inv.correo,
        fecha: new Date().toISOString(),
        estado: "pendiente",
      });
      // Aviso al negocio: no bloquea si el correo falla.
      try {
        await sendNotificationEmail(env, {
          subject: `Nueva reseña para revisar · ${config.nombreSitio}`,
          html: correoAvisoServicio(config, { nombre, negocio, proyecto: inv.proyecto, estrellas, texto }),
          remitentePorDefecto: config.remitentePorDefecto,
        });
      } catch (e) {
        console.error("[resenas-servicio] no se pudo avisar", e);
      }
      return jsonResponse(200, { ok: true, google: await enlaceGoogle(env) });
    },
  };

  return {
    config,
    invitar,
    enlaceDe,
    formulario,
    /** Resumen de las aprobadas (lo usa el borde). */
    publicas: (env: EnvBase): Promise<ResumenServicio | null> => leerPublicasServicio(env.REVIEWS_KV),
  };
}

export type ResenasServicio = ReturnType<typeof crearResenasServicio>;
