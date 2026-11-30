/**
 * RESEÑAS EN EL BORDE: llena los espacios fijos de la página con las
 * reseñas aprobadas mientras viaja al visitante (HTMLRewriter). Una sola
 * lectura de KV por visita, y solo en las rutas que se indiquen.
 *
 * Marcas en el HTML del sitio (todo nace con `hidden`):
 *   data-rs-si             se muestra si hay al menos una aprobada; si no, se quita
 *   data-rs-vacio          se quita si hay alguna (el texto "pronto…")
 *   data-rs="N"            el espacio N (1, 2, 3…): se llena o se quita
 *     data-rs-campo="texto|nombre|negocio|fecha|respuesta|estrellas"
 *     data-rs-opcional="negocio|respuesta"   se quita si ese dato viene vacío
 *
 * Seguridad: todo se inserta como texto (`html: false`). Nada escrito por
 * un cliente se vuelve marcado.
 */
import { siguienteCompleto, sinValidadores } from "../../core/borde";
import type { EnvBase } from "../../core/tipos";
import type { ResenaServicioPublica } from "./almacen";
import type { ResenasServicio } from "./servidor";

interface ElementoHtml {
  getAttribute(nombre: string): string | null;
  setAttribute(nombre: string, valor: string): void;
  removeAttribute(nombre: string): void;
  setInnerContent(contenido: string, opciones?: { html?: boolean }): void;
  remove(): void;
}
interface Reescritor {
  on(selector: string, manejador: { element?(el: ElementoHtml): void }): Reescritor;
  transform(r: Response): Response;
}
declare const HTMLRewriter: { new (): Reescritor };

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-11-29T…" → "noviembre 2026". */
export function mesResena(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export const estrellasTexto = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/** Lo que va en cada campo de un espacio. Puro: se prueba aparte. */
export function valorCampo(r: ResenaServicioPublica, campo: string): string {
  switch (campo) {
    case "texto":
      return r.texto;
    case "nombre":
      return r.nombre;
    case "negocio":
      return r.negocio;
    case "fecha":
      return mesResena(r.fecha);
    case "respuesta":
      return r.respuesta ?? "";
    case "estrellas":
      return estrellasTexto(r.estrellas);
    default:
      return "";
  }
}

export function crearBordeResenasServicio(resenas: ResenasServicio, opciones: { rutas: string[] }) {
  const rutas = new Set(opciones.rutas);
  return {
    async onRequest(ctx: { request: Request; env: EnvBase; next: (entrada?: Request) => Promise<Response> }): Promise<Response> {
      if (ctx.request.method !== "GET" || !rutas.has(new URL(ctx.request.url).pathname)) return ctx.next();
      // Sin 304: una reseña recién aprobada tiene que verse aunque el navegador guarde la página.
      const res = await siguienteCompleto(ctx.request, ctx.next);
      if (!(res.headers.get("Content-Type") || "").includes("text/html")) return res;
      let lista: ResenaServicioPublica[] = [];
      try {
        lista = (await resenas.publicas(ctx.env))?.resenas ?? [];
      } catch {
        lista = []; // si KV falla, se ve como sin reseñas
      }
      const hay = lista.length > 0;
      let actual: ResenaServicioPublica | null = null;
      return new HTMLRewriter()
        .on("[data-rs-si]", {
          element(el) {
            if (hay) el.removeAttribute("hidden");
            else el.remove();
          },
        })
        .on("[data-rs-vacio]", {
          element(el) {
            if (hay) el.remove();
          },
        })
        .on("[data-rs]", {
          element(el) {
            const n = Number(el.getAttribute("data-rs"));
            actual = Number.isInteger(n) && n >= 1 ? lista[n - 1] ?? null : null;
            if (actual) el.removeAttribute("hidden");
            else el.remove();
          },
        })
        .on("[data-rs-opcional]", {
          element(el) {
            if (!actual || !valorCampo(actual, el.getAttribute("data-rs-opcional") || "")) el.remove();
            else el.removeAttribute("hidden");
          },
        })
        .on("[data-rs-campo]", {
          element(el) {
            if (!actual) return;
            const campo = el.getAttribute("data-rs-campo") || "";
            el.setInnerContent(valorCampo(actual, campo), { html: false });
            if (campo === "estrellas") el.setAttribute("aria-label", `${actual.estrellas} de 5 estrellas`);
          },
        })
        .transform(sinValidadores(res));
    },
  };
}
