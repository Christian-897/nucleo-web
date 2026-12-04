/**
 * Dónde viven las reseñas de servicio (KV):
 *   rserv:inv:<id>      la invitación: cliente, correo, proyecto y código (vence)
 *   rserv:r:<id>        la reseña (una por invitación)
 *   rserv:publicas      resumen ya armado de las aprobadas: el sitio lo lee
 *                       de una vez (una lectura por visita)
 */
import type { AlmacenKV } from "../../core/tipos";
import { RESENAS_SERVICIO_VISIBLES } from "./config";

export type EstadoResenaServicio = "pendiente" | "aprobada" | "rechazada";

export interface InvitacionServicio {
  id: string;
  /** Nombre completo del cliente (solo para el panel). */
  cliente: string;
  /** Correo del cliente (puede venir vacío si el enlace se manda por WhatsApp). */
  correo: string;
  proyecto: string;
  token: string;
  fecha: string;
}

export interface ResenaServicio {
  id: string;
  /** Nombre público que eligió ("Camila R."). */
  nombre: string;
  /** Negocio o cargo (opcional, público). */
  negocio: string;
  estrellas: number;
  texto: string;
  /** Del panel, nunca se publican. */
  proyecto: string;
  correo: string;
  fecha: string;
  estado: EstadoResenaServicio;
  moderada?: string;
  respuesta?: { texto: string; fecha: string };
  /** v0.55: fecha de la última corrección desde el panel (no se publica). */
  editada?: string;
  /** v0.55: lo que escribió el cliente antes de la primera corrección. Respaldo, no se publica ni se muestra. */
  original?: { nombre: string; negocio: string; texto: string };
}

export interface ResenaServicioPublica {
  nombre: string;
  negocio: string;
  estrellas: number;
  texto: string;
  fecha: string;
  respuesta?: string;
}

export interface ResumenServicio {
  total: number;
  promedio: number;
  resenas: ResenaServicioPublica[];
}

export const PREFIJO_INV = "rserv:inv:";
export const PREFIJO_RS = "rserv:r:";
export const CLAVE_INV = (id: string) => `${PREFIJO_INV}${id}`;
export const CLAVE_RS = (id: string) => `${PREFIJO_RS}${id}`;
export const CLAVE_PUBLICAS_SERVICIO = "rserv:publicas";
export const ID_VALIDO_RS = /^[a-z0-9]{12}$/;
export const TOKEN_VALIDO_RS = /^[a-f0-9]{32}$/;

function leer<T>(crudo: string | null, ok: (x: T) => boolean): T | null {
  if (!crudo) return null;
  try {
    const x = JSON.parse(crudo) as T;
    return ok(x) ? x : null;
  } catch {
    return null;
  }
}
const esInv = (x: InvitacionServicio) => Boolean(x && typeof x.id === "string" && typeof x.token === "string");
const esRs = (x: ResenaServicio) => Boolean(x && typeof x.id === "string" && typeof x.texto === "string" && Number.isInteger(x.estrellas));

export const leerInvitacion = async (kv: AlmacenKV, id: string) => leer<InvitacionServicio>(await kv.get(CLAVE_INV(id)), esInv);
export const leerResenaServicio = async (kv: AlmacenKV, id: string) => leer<ResenaServicio>(await kv.get(CLAVE_RS(id)), esRs);

export async function guardarResenaServicio(kv: AlmacenKV, r: ResenaServicio): Promise<void> {
  await kv.put(CLAVE_RS(r.id), JSON.stringify(r));
}

async function listar<T>(kv: AlmacenKV, prefijo: string, ok: (x: T) => boolean): Promise<T[]> {
  const { keys } = await kv.list({ prefix: prefijo });
  const todos = await Promise.all(keys.map(async (k) => leer<T>(await kv.get(k.name), ok)));
  return todos.filter((x): x is Awaited<T> & NonNullable<T> => x !== null) as T[];
}

/** Todas las reseñas, la más nueva primero. */
export const listarResenasServicio = async (kv: AlmacenKV) =>
  (await listar<ResenaServicio>(kv, PREFIJO_RS, esRs)).sort((a, b) => b.fecha.localeCompare(a.fecha));
/** Todas las invitaciones, la más nueva primero. */
export const listarInvitaciones = async (kv: AlmacenKV) =>
  (await listar<InvitacionServicio>(kv, PREFIJO_INV, esInv)).sort((a, b) => b.fecha.localeCompare(a.fecha));

export function publicaServicio(r: ResenaServicio): ResenaServicioPublica {
  return {
    nombre: r.nombre,
    negocio: r.negocio,
    estrellas: r.estrellas,
    texto: r.texto,
    fecha: r.fecha,
    ...(r.respuesta ? { respuesta: r.respuesta.texto } : {}),
  };
}

/** Rearma el resumen público (después de aprobar, rechazar, borrar o responder). */
export async function recalcularPublicasServicio(kv: AlmacenKV): Promise<ResumenServicio> {
  const aprobadas = (await listarResenasServicio(kv)).filter((r) => r.estado === "aprobada");
  const total = aprobadas.length;
  const promedio = total ? Math.round((aprobadas.reduce((s, r) => s + r.estrellas, 0) / total) * 10) / 10 : 0;
  const resumen: ResumenServicio = { total, promedio, resenas: aprobadas.slice(0, RESENAS_SERVICIO_VISIBLES).map(publicaServicio) };
  if (total) await kv.put(CLAVE_PUBLICAS_SERVICIO, JSON.stringify(resumen));
  else await kv.delete(CLAVE_PUBLICAS_SERVICIO);
  return resumen;
}

export async function leerPublicasServicio(kv: AlmacenKV | undefined): Promise<ResumenServicio | null> {
  if (!kv) return null;
  return leer<ResumenServicio>(await kv.get(CLAVE_PUBLICAS_SERVICIO), (r) => Boolean(r && r.total > 0 && Array.isArray(r.resenas)));
}
