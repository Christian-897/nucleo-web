/**
 * Cliente headless del pago. El navegador no calcula montos ni firma nada:
 * pide iniciar el pago con el proveedor elegido y lo redirige.
 */
import type { Proveedor } from "./tipos";
import { qrComoSvg } from "../../core/qr";

export interface ResultadoIniciarPago {
  ok: boolean;
  message?: string;
  /** Errores por campo, cuando el sitio los entrega (v0.49). */
  fieldErrors?: Record<string, string[]>;
  /** Con `redirigir: false`: enlace de pago del proveedor (ya validado) y orden (v0.50.5). */
  url?: string;
  orden?: string;
}

/**
 * Inicia el pago y redirige al proveedor. `datos` es lo que el sitio
 * necesite en `prepararPedido` (ej. items del carrito y email). Lo que se
 * mande acá NO es confiable: el servidor recalcula todo.
 */
export async function irAPagar(
  datos: { proveedor?: Proveedor; [k: string]: unknown } = {},
  opciones: { endpoint?: string; redirigir?: boolean } = {}
): Promise<ResultadoIniciarPago> {
  const endpoint = opciones.endpoint ?? "/api/pago/iniciar";
  const redirigir = opciones.redirigir ?? true;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Sin redirigir = pago con QR: el servidor le pone vencimiento al enlace.
      body: JSON.stringify(redirigir ? datos : { ...datos, enCelular: true }),
    });
    const cuerpo = (await res.json().catch(() => ({}))) as {
      redirectUrl?: string;
      orden?: string;
      message?: string;
      fieldErrors?: Record<string, string[]>;
    };
    // Solo se redirige a HTTPS de los proveedores conocidos.
    if (res.ok && cuerpo.redirectUrl && destinoPermitido(cuerpo.redirectUrl)) {
      if (!redirigir) return { ok: true, url: cuerpo.redirectUrl, orden: cuerpo.orden };
      window.location.href = cuerpo.redirectUrl;
      return { ok: true };
    }
    return { ok: false, message: cuerpo.message ?? "No se pudo iniciar el pago.", fieldErrors: cuerpo.fieldErrors };
  } catch {
    return { ok: false, message: "No hay conexión. Intenta nuevamente." };
  }
}

const DOMINIOS_PAGO = [
  "flow.cl",
  "mercadopago.cl",
  "mercadopago.com",
  "mercadolibre.com",
];

/** Evita que una respuesta manipulada mande al comprador a un sitio falso. */
export function destinoPermitido(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    return DOMINIOS_PAGO.some(
      (d) => u.hostname === d || u.hostname.endsWith(`.${d}`)
    );
  } catch {
    return false;
  }
}

// ─────────────────────── pagar desde el celular (v0.50.5) ───────────────────────

export type EstadoPagoCliente = "pagada" | "rechazada" | "anulada" | "pendiente" | "desconocido";

/** Pregunta el estado de una orden (solo informa; lo que confirma es el webhook). */
export async function consultarEstadoOrden(orden: string, endpoint = "/api/pago/estado"): Promise<EstadoPagoCliente> {
  try {
    const r = await fetch(`${endpoint}?external_reference=${encodeURIComponent(orden)}`, { headers: { Accept: "application/json" } });
    const { estado } = (await r.json()) as { estado?: string };
    return estado === "pagada" || estado === "rechazada" || estado === "anulada" || estado === "pendiente" ? estado : "desconocido";
  } catch {
    return "desconocido";
  }
}

/** Imagen del QR (SVG dibujado acá, sin servicios externos). Solo para enlaces de pago permitidos. */
export function imagenQrPago(url: string, alt: string, lado = 220): HTMLImageElement | null {
  if (!destinoPermitido(url)) return null;
  const svg = qrComoSvg(url, alt);
  if (!svg) return null;
  const img = document.createElement("img");
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  img.alt = alt;
  img.width = lado;
  img.height = lado;
  return img;
}

export interface OpcionesPagoEnCelular {
  /** Página de vuelta (la misma del pago normal). Por defecto /pago/retorno/. */
  retorno?: string;
  /** Cada cuántos ms se pregunta el estado. Por defecto 4000. */
  cada?: number;
  /**
   * Minutos que se espera antes de dar el código por vencido. Por defecto 16:
   * uno más que el vencimiento del enlace en la pasarela (15), para no
   * cortar un pago que se completó en el último minuto.
   */
  maximoMin?: number;
  textos?: Partial<{
    instruccion: string;
    esperando: string;
    rechazado: string;
    vencido: string;
    enEsteEquipo: string;
  }>;
}

const TEXTOS_CELULAR = {
  instruccion: "Escanea el código con la cámara de tu celular y termina el pago ahí, con tus apps de siempre.",
  esperando: "Esperando la confirmación del pago… Esta página se actualizará sola.",
  rechazado: "El pago no se completó. Puedes intentarlo de nuevo.",
  vencido: "El código venció. Vuelve a intentarlo para generar uno nuevo.",
  enEsteEquipo: "Prefiero pagar en este computador",
};

/**
 * Muestra el cobro como QR dentro de `contenedor` y espera la confirmación:
 * cuando el webhook marca la orden como pagada, lleva a la página de retorno.
 * El contenido se arma con nodos (nunca HTML de texto).
 */
export function pagoEnCelular(
  contenedor: HTMLElement,
  pago: { url: string; orden: string },
  opciones: OpcionesPagoEnCelular = {}
): { detener: () => void } {
  const t = { ...TEXTOS_CELULAR, ...(opciones.textos ?? {}) };
  const retorno = opciones.retorno ?? "/pago/retorno/";
  const cada = Math.max(2000, opciones.cada ?? 4000);
  const limite = Date.now() + Math.max(1, opciones.maximoMin ?? 16) * 60_000;

  contenedor.replaceChildren();
  const img = imagenQrPago(pago.url, "Código QR para pagar desde el celular");
  if (!img) {
    const p = document.createElement("p");
    p.textContent = "No se pudo preparar el código. Inténtalo de nuevo.";
    contenedor.append(p);
    return { detener: () => {} };
  }
  const figura = document.createElement("figure");
  figura.className = "pago-celular__qr";
  figura.append(img);
  const instruccion = document.createElement("p");
  instruccion.className = "pago-celular__instruccion";
  instruccion.textContent = t.instruccion;
  const estado = document.createElement("p");
  estado.className = "pago-celular__estado";
  estado.setAttribute("role", "status");
  estado.setAttribute("aria-live", "polite");
  estado.textContent = t.esperando;
  const aca = document.createElement("a");
  aca.className = "pago-celular__aca";
  aca.href = pago.url;
  aca.textContent = t.enEsteEquipo;
  contenedor.append(figura, instruccion, estado, aca);
  contenedor.hidden = false;

  let activo = true;
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const detener = () => {
    activo = false;
    if (reloj) clearTimeout(reloj);
  };
  const revisar = async () => {
    if (!activo) return;
    if (Date.now() > limite) {
      estado.textContent = t.vencido;
      figura.classList.add("pago-celular__qr--vencido");
      return detener();
    }
    const e = await consultarEstadoOrden(pago.orden);
    if (!activo) return;
    if (e === "pagada") {
      detener();
      window.location.href = `${retorno}?external_reference=${encodeURIComponent(pago.orden)}`;
      return;
    }
    if (e === "rechazada" || e === "anulada") {
      estado.textContent = t.rechazado;
      return detener();
    }
    reloj = setTimeout(revisar, cada);
  };
  reloj = setTimeout(revisar, cada);
  return { detener };
}
