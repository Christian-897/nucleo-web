/**
 * RESEÑAS DE SERVICIO EN EL PANEL (v0.51): pedir, aprobar, rechazar,
 * responder y eliminar. Nada se publica sin aprobación. Lo que escribió un
 * cliente se pone siempre como texto en la pantalla.
 *
 *   GET  /api/admin/resenas-servicio   reseñas (pendientes primero) e invitaciones sin respuesta
 *   POST { accion: "invitar", cliente, correo?, proyecto? }      → { enlace, correo }
 *        { accion: "aprobar" | "rechazar" | "eliminar", id }
 *        { accion: "responder", id, texto }                      (texto vacío = quitar la respuesta)
 *        { accion: "editar", id, nombre, negocio, texto }         (v0.55: corregir nombre, negocio o texto;
 *                                                                las estrellas no se cambian)
 *        { accion: "borrar-invitacion", id }
 *
 * "Eliminar" borra todo: la reseña y la invitación (el enlace deja de servir).
 * Es lo que se usa cuando un cliente pide retirar su reseña.
 *
 * "Editar" (v0.55) corrige faltas o completa el negocio sin volver a molestar
 * al cliente. Lo que escribió originalmente queda guardado en silencio
 * (`original`) la primera vez; no se publica ni se muestra.
 */
import {
  CLAVE_INV,
  CLAVE_RS,
  guardarResenaServicio,
  ID_VALIDO_RS,
  leerResenaServicio,
  listarInvitaciones,
  listarResenasServicio,
  recalcularPublicasServicio,
} from "../resenas-servicio/almacen";
import { LIMITES_RESENA_SERVICIO } from "../resenas-servicio/config";
import { linea as lineaTexto, parrafo, type ResenasServicio } from "../resenas-servicio/servidor";
const linea = (v: unknown) => lineaTexto(v, 2000);
import { type Ctx, exigirSesion, jsonResponse, leerJson } from "./http";

const MAXIMO = 300;
const ACCIONES = ["invitar", "aprobar", "rechazar", "eliminar", "responder", "editar", "borrar-invitacion"];

export function crearGestionResenasServicio(resenas: ResenasServicio) {
  async function get(ctx: Ctx): Promise<Response> {
    const s = await exigirSesion(ctx, false);
    if (s instanceof Response) return s;
    const kv = ctx.env.REVIEWS_KV;
    if (!kv) return jsonResponse(200, { pendientes: 0, total: 0, resenas: [], esperando: [] });
    const [todas, invitaciones] = await Promise.all([listarResenasServicio(kv), listarInvitaciones(kv)]);
    const conResena = new Set(todas.map((r) => r.id));
    const orden = { pendiente: 0, aprobada: 1, rechazada: 2 } as const;
    const lista = todas.sort((a, b) => orden[a.estado] - orden[b.estado] || b.fecha.localeCompare(a.fecha)).slice(0, MAXIMO);
    return jsonResponse(200, {
      pendientes: todas.filter((r) => r.estado === "pendiente").length,
      total: todas.length,
      resenas: lista.map((r) => ({
        id: r.id,
        nombre: r.nombre,
        negocio: r.negocio,
        estrellas: r.estrellas,
        texto: r.texto,
        proyecto: r.proyecto,
        correo: r.correo,
        fecha: r.fecha,
        estado: r.estado,
        respuesta: r.respuesta?.texto ?? "",
      })),
      esperando: invitaciones
        .filter((i) => !conResena.has(i.id))
        .slice(0, MAXIMO)
        .map((i) => ({ id: i.id, cliente: i.cliente, correo: i.correo, proyecto: i.proyecto, fecha: i.fecha, enlace: resenas.enlaceDe(i) })),
    });
  }

  async function post(ctx: Ctx): Promise<Response> {
    const s = await exigirSesion(ctx, true);
    if (s instanceof Response) return s;
    const kv = ctx.env.REVIEWS_KV;
    if (!kv) return jsonResponse(503, { message: "Falta el almacenamiento (KV) en Cloudflare." });
    const c = await leerJson(ctx.request);
    const accion = String(c?.accion ?? "");
    if (!ACCIONES.includes(accion)) return jsonResponse(400, { message: "Solicitud inválida." });

    if (accion === "invitar") {
      const r = await resenas.invitar(ctx.env, { cliente: c!.cliente, correo: c!.correo, proyecto: c!.proyecto });
      if (!r.ok) return jsonResponse(400, { message: r.message, errores: r.errores });
      return jsonResponse(200, { ok: true, enlace: r.enlace, correo: r.correo });
    }

    const id = typeof c!.id === "string" && ID_VALIDO_RS.test(c!.id) ? c!.id : "";
    if (!id) return jsonResponse(400, { message: "Solicitud inválida." });

    if (accion === "borrar-invitacion") {
      await kv.delete(CLAVE_INV(id));
      return jsonResponse(200, { ok: true });
    }

    const r = await leerResenaServicio(kv, id);
    if (!r) return jsonResponse(404, { message: "Esa reseña ya no existe. Recarga la lista." });
    if (accion === "eliminar") {
      await kv.delete(CLAVE_RS(id));
      await kv.delete(CLAVE_INV(id));
    } else if (accion === "editar") {
      const L = LIMITES_RESENA_SERVICIO;
      const nombre = linea(c!.nombre);
      const negocio = linea(c!.negocio);
      const texto = parrafo(c!.texto);
      const errores: Record<string, string> = {};
      if (nombre.length < 2 || nombre.length > L.nombre) errores.nombre = `El nombre va de 2 a ${L.nombre} caracteres.`;
      if (negocio.length > L.negocio) errores.negocio = `El negocio puede tener hasta ${L.negocio} caracteres.`;
      if (texto.length < 10 || texto.length > L.texto) errores.texto = `La reseña va de 10 a ${L.texto} caracteres.`;
      if (Object.keys(errores).length) return jsonResponse(400, { message: "Revisa lo marcado.", errores });
      if (nombre !== r.nombre || negocio !== r.negocio || texto !== r.texto) {
        r.original ??= { nombre: r.nombre, negocio: r.negocio, texto: r.texto };
        r.nombre = nombre;
        r.negocio = negocio;
        r.texto = texto;
        r.editada = new Date().toISOString();
        await guardarResenaServicio(kv, r);
      }
    } else if (accion === "responder") {
      const texto = parrafo(c!.texto);
      if (texto.length > LIMITES_RESENA_SERVICIO.respuesta) {
        return jsonResponse(400, { message: `La respuesta puede tener hasta ${LIMITES_RESENA_SERVICIO.respuesta} caracteres.` });
      }
      if (texto) r.respuesta = { texto, fecha: new Date().toISOString() };
      else delete r.respuesta;
      await guardarResenaServicio(kv, r);
    } else {
      r.estado = accion === "aprobar" ? "aprobada" : "rechazada";
      r.moderada = new Date().toISOString();
      await guardarResenaServicio(kv, r);
    }
    const resumen = await recalcularPublicasServicio(kv);
    return jsonResponse(200, { ok: true, publicadas: resumen.total });
  }

  return { get, post };
}
