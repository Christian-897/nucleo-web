import { z } from "zod";
import { normalizeInput, trimmedString } from "../../core/validar";
import { conceptosDe, limitesDe, type ConfigPagoLibre } from "./config";
import { formatearMonto, leerMonto } from "./monto";
import { rutValido, formatearRut } from "../../core/rut";
import { desgloseIva, type DatosFactura, type Desglose, type DocumentoTributario } from "./tributario";

export interface DatosPagoLibre {
  nombre: string;
  email: string;
  concepto: string;
  /** Lo que escribió el cliente (neto o total, según `montos`). */
  monto: number;
  detalle: string;
  /** v0.50.6: documento, desglose calculado acá y datos de factura. */
  documento: DocumentoTributario;
  desglose: Desglose;
  factura?: DatosFactura;
}

export type ResultadoValidacion =
  | { ok: true; datos: DatosPagoLibre }
  | { ok: false; fieldErrors: Record<string, string[]> };

/** Valida lo que mandó el navegador. Nada de esto es confiable hasta pasar por aquí. */
export function validarPagoLibre(cuerpo: Record<string, unknown>, config: ConfigPagoLibre): ResultadoValidacion {
  const ids = conceptosDe(config).map((c) => c.id) as [string, ...string[]];
  const { minimo, maximo } = limitesDe(config);
  const texto = (v: unknown, lineas = false) => (typeof v === "string" ? normalizeInput(v, { allowNewlines: lineas }) : v);

  const esquema = z.object({
    nombre: trimmedString(80, 2),
    email: z.string().trim().max(120).email("Ingresa un correo válido."),
    concepto: z.enum(ids, { errorMap: () => ({ message: "Elige qué estás pagando." }) }),
    detalle: z.string().trim().max(200, "Escribe como máximo 200 caracteres.").optional().default(""),
    aceptaTerminos: z.literal(true, { errorMap: () => ({ message: "Debes aceptar los términos para continuar." }) }),
  });
  const r = esquema.safeParse({
    nombre: texto(cuerpo.nombre),
    email: texto(cuerpo.email),
    concepto: cuerpo.concepto,
    detalle: texto(cuerpo.detalle ?? ""),
    aceptaTerminos: cuerpo.aceptaTerminos,
  });
  const fieldErrors: Record<string, string[]> = r.success ? {} : { ...(r.error.flatten().fieldErrors as Record<string, string[]>) };

  const monto = leerMonto(cuerpo.monto);
  if (monto === null) fieldErrors.monto = ["Escribe el monto en pesos, sin decimales. Ej: 150.000"];
  else if (monto < minimo) fieldErrors.monto = [`El monto mínimo es ${formatearMonto(minimo)}.`];
  else if (monto > maximo) fieldErrors.monto = [`El monto máximo es ${formatearMonto(maximo)}. Para montos mayores, escríbenos.`];

  // Boleta o factura: solo si el sitio ofrece factura; si no, siempre boleta.
  const documento: DocumentoTributario = config.factura && cuerpo.documento === "factura" ? "factura" : "boleta";
  let factura: DatosFactura | undefined;
  if (documento === "factura") {
    const fe = z.object({
      rutEmpresa: z.string().refine(rutValido, "Revisa el RUT: el dígito verificador no cuadra."),
      razonSocial: trimmedString(100, 2),
      giro: trimmedString(80, 2),
      direccion: trimmedString(150, 5),
    }).safeParse({
      rutEmpresa: texto(cuerpo.rutEmpresa ?? ""),
      razonSocial: texto(cuerpo.razonSocial ?? ""),
      giro: texto(cuerpo.giro ?? ""),
      direccion: texto(cuerpo.direccion ?? ""),
    });
    if (fe.success) {
      factura = { rut: formatearRut(fe.data.rutEmpresa), razonSocial: fe.data.razonSocial, giro: fe.data.giro, direccion: fe.data.direccion };
    } else {
      Object.assign(fieldErrors, fe.error.flatten().fieldErrors);
    }
  }

  if (!r.success || Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  const desglose = desgloseIva(monto!, { montos: config.montos, tasaIva: config.tasaIva });
  return {
    ok: true,
    datos: { nombre: r.data.nombre, email: r.data.email, concepto: r.data.concepto, monto: monto!, detalle: r.data.detalle, documento, desglose, ...(factura ? { factura } : {}) },
  };
}
