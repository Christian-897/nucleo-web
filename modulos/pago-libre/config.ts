import type { EnvPago } from "../pago/config";
import type { Proveedor } from "../pago/tipos";

/**
 * Pago libre (v0.49): la persona escribe el monto que acordó con el negocio
 * (un anticipo, el saldo final o un extra) y paga con Flow o Mercado Pago,
 * en cuotas si su tarjeta lo permite. Pensado para servicios que se cotizan
 * caso a caso, donde no hay un catálogo con precios fijos.
 */
export interface ConceptoPago {
  /** Identificador estable (va en el pedido). Solo minúsculas, números y guiones. */
  id: string;
  /** Lo que ve la persona en el formulario y en los correos. */
  label: string;
}

export interface ConfigPagoLibre {
  nombreSitio: string;
  /** Proveedores habilitados. Ej: ["flow", "mercadopago"]. */
  proveedores: Proveedor[];
  /** Opciones de "¿Qué estás pagando?". Por defecto: anticipo, saldo y servicio adicional. */
  conceptos?: ConceptoPago[];
  /** Monto mínimo en pesos. Por defecto $5.000 (frena las pruebas de tarjetas robadas). */
  montoMinimo?: number;
  /** Monto máximo en pesos. Por defecto $5.000.000. */
  montoMaximo?: number;
  /** Remitente de respaldo si no hay RESEND_FROM. */
  remitentePorDefecto?: string;
  /** Colores de los correos. */
  coloresCorreo?: { acento?: string; fondo?: string; tinta?: string };
  /** Ruta del panel, para el enlace del aviso interno. Por defecto "/admin/". */
  rutaPanel?: string;
  /** Días que se guarda cada pago en el panel. Por defecto 400 (más de un año). */
  retencionDias?: number;
  /** Tope de intentos por IP (además del de `pago`). Por defecto 5 cada 10 minutos. */
  rateLimit?: { max: number; ventanaSeg: number };
  /**
   * Medio «Transferencia» (v0.50.3): un pago por transferencia bancaria que
   * cobra Flow (Khipu o Etpay, según lo activado en la cuenta). Exige "flow"
   * en `proveedores`. Con `medioFlow` (el identificador que Flow muestra en
   * Medios de pago) el pagador va directo a ese medio; sin él, Flow le muestra
   * su página para elegir. En los correos y el panel se ve «Transferencia (Flow)».
   */
  transferencia?: { medioFlow?: number };
  /**
   * Nombre en el estado de cuenta de la tarjeta, solo Mercado Pago (v0.50.4).
   * Por defecto, `nombreSitio`. Se limpia y recorta a 13 caracteres.
   */
  descriptorTarjeta?: string;
  /** v0.54: rechazar webhooks de Mercado Pago si falta MP_WEBHOOK_SECRET (ver ConfigPago). */
  exigirFirmaMercadoPago?: boolean;
  /**
   * Boleta o factura (v0.50.6). «con-iva» (por defecto): el monto que escribe
   * el cliente es el total. «neto»: se le suma el IVA y se cobra el total.
   * El cálculo lo hace siempre el servidor.
   */
  montos?: "con-iva" | "neto";
  /** Tasa de IVA. Por defecto 0,19. */
  tasaIva?: number;
  /** Ofrecer factura: pide RUT (con dígito verificador), razón social, giro y dirección. */
  factura?: boolean;
}

/** Medio elegido dentro de un proveedor. Hoy solo existe la transferencia por Flow. */
export type MedioPagoLibre = "transferencia";

/** Nombre del medio para correos y panel: «Flow», «Mercado Pago» o «Transferencia (Flow)». */
export function nombreMedio(p: { proveedor: string; medio?: string }): string {
  if (p.medio === "transferencia") return "Transferencia (Flow)";
  return p.proveedor === "flow" ? "Flow" : p.proveedor === "mercadopago" ? "Mercado Pago" : p.proveedor;
}

export interface EnvPagoLibre extends EnvPago {
  TURNSTILE_SECRET_KEY?: string;
}

export const CONCEPTOS_POR_DEFECTO: ConceptoPago[] = [
  { id: "anticipo", label: "Anticipo (50 %)" },
  { id: "saldo", label: "Saldo final (50 %)" },
  { id: "extra", label: "Servicio adicional" },
];

export const MONTO_MINIMO_DEFECTO = 5_000;
export const MONTO_MAXIMO_DEFECTO = 5_000_000;

export function conceptosDe(config: ConfigPagoLibre): ConceptoPago[] {
  return config.conceptos?.length ? config.conceptos : CONCEPTOS_POR_DEFECTO;
}

export function limitesDe(config: ConfigPagoLibre): { minimo: number; maximo: number } {
  return {
    minimo: config.montoMinimo ?? MONTO_MINIMO_DEFECTO,
    maximo: config.montoMaximo ?? MONTO_MAXIMO_DEFECTO,
  };
}
