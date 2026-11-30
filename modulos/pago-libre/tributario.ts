/**
 * Boleta o factura y desglose del IVA (v0.50.6). Funciones puras: las usan
 * el servidor (que es quien decide el total) y el navegador (solo para
 * mostrar el resumen mientras se escribe).
 */

export type DocumentoTributario = "boleta" | "factura";

export interface DatosFactura {
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
}

export const TASA_IVA_DEFECTO = 0.19;

export interface Desglose {
  neto: number;
  iva: number;
  total: number;
}

/**
 * Con montos netos: IVA = neto × tasa (redondeado) y total = neto + IVA.
 * Con montos con IVA incluido: neto = total ÷ (1 + tasa) y el IVA es la diferencia.
 * Total igual con boleta o factura: el documento solo cambia cómo se muestra.
 */
export function desgloseIva(monto: number, opciones: { montos?: "neto" | "con-iva"; tasaIva?: number } = {}): Desglose {
  const tasa = opciones.tasaIva ?? TASA_IVA_DEFECTO;
  const m = Math.max(0, Math.round(monto));
  if (opciones.montos === "neto") {
    const iva = Math.round(m * tasa);
    return { neto: m, iva, total: m + iva };
  }
  const neto = Math.round(m / (1 + tasa));
  return { neto, iva: m - neto, total: m };
}
