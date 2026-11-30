/**
 * Lado del navegador del pago libre: no arrastra código del servidor.
 *
 *   import { pagarLibre, leerMonto } from "nucleo-web/pago-libre/cliente";
 *   const r = await pagarLibre({ proveedor: "flow", nombre, email, concepto, monto, detalle, aceptaTerminos: true, turnstileToken });
 *   if (!r.ok) mostrar(r.message, r.fieldErrors);   // si sale bien, el navegador ya se fue a Flow / Mercado Pago
 */
import { irAPagar, type ResultadoIniciarPago } from "../pago/cliente";
export { pagoEnCelular, consultarEstadoOrden, type OpcionesPagoEnCelular } from "../pago/cliente";
// Solo para mostrar el resumen mientras se escribe: el total lo decide el servidor.
export { desgloseIva, TASA_IVA_DEFECTO, type Desglose } from "./tributario";
export { rutValido, formatearRut } from "../../core/rut";
import type { Proveedor } from "../pago/tipos";

export { leerMonto, formatearMonto } from "./monto";
export type { ResultadoIniciarPago };

export interface DatosPagoLibreCliente {
  proveedor: Proveedor;
  nombre: string;
  email: string;
  concepto: string;
  /** Como lo escribió la persona ("154.700") o ya como número: el servidor lo valida igual. */
  monto: string | number;
  detalle?: string;
  aceptaTerminos: boolean;
  turnstileToken: string;
  /** «transferencia» = transferencia bancaria cobrada por Flow (el sitio la activa con `transferencia`). */
  medio?: "transferencia";
  [k: string]: unknown;
}

/**
 * Traduce la opción elegida en el formulario a proveedor + medio:
 * "flow" | "mercadopago" | "transferencia" (esta última va por Flow).
 *
 *   const r = await pagarLibre({ ...opcionDePago(fd.get("proveedor")), nombre, email, … });
 */
export function opcionDePago(valor: unknown): { proveedor: Proveedor; medio?: "transferencia" } {
  if (valor === "mercadopago") return { proveedor: "mercadopago" };
  if (valor === "transferencia") return { proveedor: "flow", medio: "transferencia" };
  return { proveedor: "flow" };
}

/**
 * Con `redirigir: false` no se va a Flow / Mercado Pago: devuelve `url` y `orden`
 * para mostrar el cobro como QR con `pagoEnCelular` (v0.50.5).
 */
export function pagarLibre(datos: DatosPagoLibreCliente, opciones: { endpoint?: string; redirigir?: boolean } = {}): Promise<ResultadoIniciarPago> {
  return irAPagar(datos, opciones);
}
