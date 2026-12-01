import { leerDecision } from "./consentimiento";
/**
 * EVENTOS DE LA TIENDA para medir (navegador). El carrito y la compra los
 * emiten en `window`; cada herramienta de medición (Google Analytics, y más
 * adelante otras) los escucha por su cuenta. Así el carrito no depende de
 * ninguna herramienta, y un sitio sin medición no carga nada.
 *
 * Solo viajan datos del producto y del pedido (id, nombre, precio, cantidad,
 * número de orden, monto). Nunca datos del comprador.
 */

export const EVENTO_AGREGAR = "nucleo:carrito-agregado";
export const EVENTO_INICIAR_COMPRA = "nucleo:compra-iniciada";
export const EVENTO_COMPRA = "nucleo:compra-confirmada";
/** Negocios de servicios (v0.52): un formulario enviado (pedir propuesta, contacto…). */
export const EVENTO_SOLICITUD = "nucleo:solicitud-enviada";
/** Negocios de servicios (v0.52): clic para escribir o llamar (WhatsApp, teléfono, correo). */
export const EVENTO_CONTACTO = "nucleo:contacto";

export interface ProductoMedido {
  productoId: string;
  nombre: string;
  precio: number;
  cantidad: number;
}

export interface DetalleAgregar {
  producto: ProductoMedido;
}
export interface DetalleIniciarCompra {
  productos: ProductoMedido[];
  total: number;
}
export interface DetalleCompra {
  orden: string;
  monto: number;
  /** Lo que se compró (los productos con que se fue a pagar). Puede venir vacío. */
  productos: ProductoMedido[];
}

export interface DetalleSolicitud {
  /** Qué formulario: "propuesta", "contacto"… (letras, números, - y _). */
  tipo: string;
}
export type CanalContacto = "whatsapp" | "telefono" | "correo";
export interface DetalleContacto {
  canal: CanalContacto;
}

export interface EventoTienda {
  nombre: string;
  detalle: unknown;
}

/**
 * Además del evento, cada aviso queda en una cola de la página: una
 * herramienta que arranca DESPUÉS (por ejemplo, al aceptar las cookies o
 * porque su script cargó más tarde) igual se entera de lo que pasó en esta
 * página. No se guarda entre páginas.
 */
function cola(): EventoTienda[] {
  const w = window as unknown as { __nucleoEventos?: EventoTienda[] };
  if (!Array.isArray(w.__nucleoEventos)) w.__nucleoEventos = [];
  return w.__nucleoEventos;
}

function emitir(nombre: string, detalle: unknown): void {
  try {
    if (typeof window === "undefined" || typeof CustomEvent === "undefined") return;
    // v0.54: a la cola (que las herramientas leen al arrancar) solo entra lo que pasa
    // DESPUÉS de aceptar. Lo anterior a la decisión no se envía nunca, ni al aceptar.
    if (leerDecision()?.medicion === true) {
      const c = cola();
      c.push({ nombre, detalle });
      if (c.length > 20) c.splice(0, c.length - 20);
    }
    window.dispatchEvent(new CustomEvent(nombre, { detail: detalle }));
  } catch {
    // Medir nunca debe romper la compra.
  }
}

/**
 * Para las herramientas de medición: recibe los eventos que ya pasaron en
 * esta página y los que vengan. Devuelve una función para dejar de escuchar.
 */
export function escucharEventos(fn: (e: EventoTienda) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const nombres = [EVENTO_AGREGAR, EVENTO_INICIAR_COMPRA, EVENTO_COMPRA, EVENTO_SOLICITUD, EVENTO_CONTACTO];
  for (const e of cola().slice()) {
    try {
      fn(e);
    } catch {
      /* una herramienta con error no corta a las demás */
    }
  }
  const oyentes = nombres.map((nombre) => {
    const h = (ev: Event) => {
      try {
        fn({ nombre, detalle: (ev as CustomEvent).detail });
      } catch {
        /* idem */
      }
    };
    window.addEventListener(nombre, h);
    return () => window.removeEventListener(nombre, h);
  });
  return () => oyentes.forEach((q) => q());
}

function limpiarProducto(p: Partial<ProductoMedido>): ProductoMedido {
  return {
    productoId: String(p.productoId ?? "").slice(0, 80),
    nombre: String(p.nombre ?? "").slice(0, 120),
    precio: Number.isFinite(Number(p.precio)) ? Math.max(0, Number(p.precio)) : 0,
    cantidad: Math.max(1, Math.floor(Number(p.cantidad) || 1)),
  };
}

/** Lo llama el carrito al agregar un producto. */
export function emitirAgregar(p: Partial<ProductoMedido>): void {
  emitir(EVENTO_AGREGAR, { producto: limpiarProducto(p) } satisfies DetalleAgregar);
}

const CLAVE_EN_CURSO = "nucleo:compra-en-curso";
const HORAS_EN_CURSO = 48;

/**
 * Lo llama la compra cuando los datos están bien y se va a pagar. Además
 * guarda en el navegador qué productos se fueron a pagar, para que la
 * página de retorno sepa qué se compró (aunque el carrito cambie).
 */
export function emitirIniciarCompra(productos: Partial<ProductoMedido>[], total?: number): void {
  const lista = productos.map(limpiarProducto);
  const suma = lista.reduce((a, p) => a + p.precio * p.cantidad, 0);
  const t = typeof total === "number" && Number.isFinite(total) && total >= 0 ? total : suma;
  try {
    localStorage.setItem(CLAVE_EN_CURSO, JSON.stringify({ productos: lista.slice(0, 50), fecha: Date.now() }));
  } catch {
    // Sin almacenamiento: la compra se medirá sin el detalle de productos.
  }
  emitir(EVENTO_INICIAR_COMPRA, { productos: lista, total: t } satisfies DetalleIniciarCompra);
}

/** Los productos con que se fue a pagar (si es de las últimas 48 horas). */
function leerCompraEnCurso(): ProductoMedido[] {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE_EN_CURSO) || "null");
    if (!d || !Array.isArray(d.productos) || typeof d.fecha !== "number") return [];
    if (Date.now() - d.fecha > HORAS_EN_CURSO * 3_600_000) return [];
    return d.productos.slice(0, 50).map(limpiarProducto).filter((p: ProductoMedido) => p.productoId);
  } catch {
    return [];
  }
}

const ORDEN_MEDIBLE = /^[A-Za-z0-9_-]{1,64}$/;
const CLAVE_MEDIDAS = "nucleo:compras-medidas";

/**
 * Para la página de retorno del pago (`/pago/retorno`): avisa UNA vez por
 * orden que la compra quedó pagada, aunque la persona recargue la página.
 * Llamarla solo cuando `/api/pago/estado` responde `estado: "pagada"`.
 * Los productos se toman de lo que se fue a pagar (lo guardó la compra);
 * también se pueden pasar. Devuelve true si avisó.
 */
export function avisarCompraConfirmada(orden: string, monto: number, productos?: Partial<ProductoMedido>[]): boolean {
  if (!ORDEN_MEDIBLE.test(String(orden)) || !Number.isFinite(Number(monto)) || Number(monto) < 0) return false;
  let medidas: string[] = [];
  try {
    medidas = JSON.parse(localStorage.getItem(CLAVE_MEDIDAS) || "[]");
    if (!Array.isArray(medidas)) medidas = [];
  } catch {
    medidas = [];
  }
  if (medidas.includes(orden)) return false;
  try {
    localStorage.setItem(CLAVE_MEDIDAS, JSON.stringify([...medidas, orden].slice(-30)));
  } catch {
    // Sin almacenamiento: igual se avisa (como mucho, se contaría de nuevo al recargar).
  }
  const lista = productos ? productos.map(limpiarProducto).filter((p) => p.productoId) : leerCompraEnCurso();
  try {
    localStorage.removeItem(CLAVE_EN_CURSO);
  } catch {
    /* nada */
  }
  emitir(EVENTO_COMPRA, { orden, monto: Number(monto), productos: lista } satisfies DetalleCompra);
  return true;
}

// ─────────────── negocios de servicios (v0.52) ───────────────

/**
 * Un formulario se envió bien (pedir propuesta, contacto…). Lo llama el
 * formulario al recibir "ok" del servidor. Solo viaja el TIPO de formulario,
 * nunca lo que escribió la persona.
 */
export function avisarSolicitud(tipo: string): void {
  const t = String(tipo ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) || "formulario";
  emitir(EVENTO_SOLICITUD, { tipo: t } satisfies DetalleSolicitud);
}

/** Clic para contactar por WhatsApp, teléfono o correo. */
export function avisarContacto(canal: CanalContacto): void {
  if (canal !== "whatsapp" && canal !== "telefono" && canal !== "correo") return;
  emitir(EVENTO_CONTACTO, { canal } satisfies DetalleContacto);
}

/** ¿A qué canal lleva este enlace? Puro (para probar). */
export function canalDeEnlace(href: string): CanalContacto | null {
  const h = String(href ?? "").trim().toLowerCase();
  if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com)\//.test(h) || h.startsWith("whatsapp:")) return "whatsapp";
  if (h.startsWith("tel:")) return "telefono";
  if (h.startsWith("mailto:")) return "correo";
  return null;
}

let contactosEscuchados = false;

/**
 * Mide los clics en enlaces de WhatsApp, teléfono y correo de toda la página
 * (un solo oyente, sirve también para enlaces que aparecen después). Lo
 * inicia el aviso de cookies; las herramientas lo envían solo si se aceptó.
 */
export function escucharContactos(raiz: Document | HTMLElement = document): void {
  if (typeof window === "undefined" || contactosEscuchados) return;
  contactosEscuchados = true;
  raiz.addEventListener(
    "click",
    (e) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const canal = canalDeEnlace(a.getAttribute("href") || "");
      if (canal) avisarContacto(canal);
    },
    { capture: true }
  );
}
