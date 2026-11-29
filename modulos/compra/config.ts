import type { EnvPago } from "../pago/config";
import type { ConfirmacionPago, PedidoGuardado } from "../pago/config";
import type { CatalogoODinamico } from "../catalogo/almacen";
import type { Proveedor } from "../pago/tipos";
import type { FuenteDespacho } from "../despacho/almacen";

export type EnvCompra = EnvPago;

/** Lo propio de cada tienda. Todo lo demás lo resuelve el módulo. */
export interface ConfigCompra {
  nombreSitio: string;
  /** Catálogo fijo (JSON) o editable desde el panel (crearCatalogoEditable). */
  catalogo: CatalogoODinamico;
  proveedores: Proveedor[];
  envio: {
    /** Ej: "Envío por pagar". */
    modalidad: string;
    /** Explicación para el comprador. */
    detalle: string;
  };
  /**
   * Cobro del despacho por zona, editable en el panel (crearDespachoEditable).
   * Sin esto, el despacho es siempre "por pagar" (como antes).
   */
  despacho?: FuenteDespacho;
  /** Texto del correo al comprador cuando compra productos digitales. */
  mensajeDigital?: string;
  remitentePorDefecto?: string;
  coloresCorreo?: { acento?: string; fondo?: string };
  /**
   * Nombre en el estado de cuenta de la tarjeta, solo Mercado Pago (v0.50.4).
   * Por defecto, `nombreSitio`. Se limpia y recorta a 13 caracteres.
   */
  descriptorTarjeta?: string;
  /** Días que se guardan los datos del pedido en KV. Por defecto 90. */
  retencionDias?: number;
  /** Zona horaria para agrupar las ventas por día en las métricas. Por defecto America/Santiago. */
  zonaHoraria?: string;
  /** Máximo de productos distintos por pedido. Por defecto 30. */
  maxLineas?: number;
  /** Algo extra al confirmarse un pago (ya verificado y sin repetir). */
  alConfirmar?: (pedido: PedidoGuardado, confirmacion: ConfirmacionPago, env: EnvCompra) => void | Promise<void>;
}
