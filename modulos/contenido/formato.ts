/**
 * TAMAÑO, GROSOR Y LETRA DE UN TEXTO PUNTUAL (v0.59; grosor desde v0.61).
 *
 * Los campos `fuente` y las variables del tema deciden la letra general del
 * sitio. Esto permite salirse de esa regla en UN texto: agrandarlo,
 * achicarlo, ponerlo en negrita o darle otra letra de la lista.
 *
 * Se guardan solo nombres de listas cerradas ("120", "700", "lora"), nunca una
 * medida ni un estilo escrito por alguien. El borde pone los atributos
 * data-t, data-g y data-f en el elemento [data-c], y /tema.css trae las reglas que
 * los activan (solo las que se usan).
 *
 * El tamaño usa `zoom` y no `font-size` porque multiplica la medida que el
 * texto ya tiene, sin que el núcleo conozca el diseño del sitio.
 */
import { fuentePorId } from "./fuentes";
import type { Campo, Esquema, Formato, Formatos, TipoCampo, Valores } from "./tipos";

/** Porcentajes disponibles. "100" es el tamaño del sitio y no se guarda. */
export const TAMANOS_TEXTO = ["70", "80", "90", "100", "110", "120", "130", "140", "150"];

/** Grosores que se ofrecen, además del que trae el diseño. */
export const GROSORES_TEXTO = [
  { id: "700", nombre: "Negrita" },
  { id: "400", nombre: "Sin negrita" },
];

/** Letras distintas que se pueden sumar así: cada una es otra descarga para el visitante. */
export const MAX_LETRAS_EXTRA = 3;

const CON_TEXTO: TipoCampo[] = ["texto", "parrafo", "email", "telefono", "mapa"];

/** ¿A este campo se le puede cambiar el tamaño y la letra? (`formato: false` lo apaga.) */
export function admiteFormato(campo: Campo | undefined): campo is Campo {
  return Boolean(campo) && campo!.formato !== false && CON_TEXTO.includes(campo!.tipo);
}

export type ResultadoFormato = { ok: true; valor: Formato } | { ok: false; error: string };

/** Vacío ({}) significa "como el resto del sitio". */
export function validarFormato(campo: Campo | undefined, entrada: unknown): ResultadoFormato {
  if (!admiteFormato(campo)) return { ok: false, error: "A ese texto no se le puede cambiar el tamaño ni la letra." };
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) return { ok: false, error: "Valor inválido." };
  const { t, g, f } = entrada as Record<string, unknown>;
  const valor: Formato = {};
  if (t !== undefined && t !== "" && t !== "100") {
    if (typeof t !== "string" || !TAMANOS_TEXTO.includes(t)) return { ok: false, error: "Ese tamaño no existe." };
    valor.t = t;
  }
  if (g !== undefined && g !== "") {
    if (typeof g !== "string" || !GROSORES_TEXTO.some((x) => x.id === g)) return { ok: false, error: "Ese grosor no existe." };
    valor.g = g;
  }
  if (f !== undefined && f !== "") {
    const fuente = typeof f === "string" ? fuentePorId(f) : undefined;
    if (!fuente) return { ok: false, error: "Esa tipografía no está en la lista." };
    if (campo.tipo === "parrafo" && !fuente.roles.includes("texto")) {
      return { ok: false, error: "Esa letra es solo para títulos: en un párrafo cuesta leerla." };
    }
    valor.f = fuente.id;
  }
  return { ok: true, valor };
}

/** Letras usadas en los formatos, sin repetir. */
export function letrasDeFormatos(formatos: Formatos): string[] {
  return [...new Set(Object.values(formatos).flatMap((x) => (x.f ? [x.f] : [])))];
}

/**
 * Valida un conjunto y lo suma a lo ya guardado. Un formato vacío quita el
 * que hubiera. Ignora claves que no están en el esquema.
 */
export function aplicarFormatos(
  esquema: Esquema,
  actuales: Formatos,
  entrada: unknown
): { formatos: Formatos; errores: Record<string, string> } {
  const formatos: Formatos = { ...actuales };
  const errores: Record<string, string> = {};
  if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) return { formatos, errores: { _: "Solicitud inválida." } };
  const porClave = new Map(esquema.campos.map((c) => [c.clave, c]));
  for (const [clave, v] of Object.entries(entrada as Record<string, unknown>)) {
    if (!porClave.has(clave)) continue;
    const r = validarFormato(porClave.get(clave), v);
    if (!r.ok) errores[clave] = r.error;
    else if (r.valor.t || r.valor.g || r.valor.f) formatos[clave] = r.valor;
    else delete formatos[clave];
  }
  return { formatos, errores };
}

/** Reglas de CSS para los formatos en uso. Todo sale de las listas cerradas. */
export function cssFormatos(formatos: Formatos): string {
  const tamanos = [...new Set(Object.values(formatos).flatMap((x) => (x.t && TAMANOS_TEXTO.includes(x.t) ? [x.t] : [])))].sort();
  const reglas = tamanos.map((t) => `[data-c][data-t="${t}"] { zoom: ${Number(t) / 100}; }`);
  for (const { id } of GROSORES_TEXTO) {
    if (Object.values(formatos).some((x) => x.g === id)) reglas.push(`[data-c][data-g="${id}"] { font-weight: ${id} !important; }`);
  }
  for (const id of letrasDeFormatos(formatos).sort()) {
    const f = fuentePorId(id);
    // !important (también en el grosor): el diseño de cada sitio puede fijarla con más fuerza.
    if (f) reglas.push(`[data-c][data-f="${f.id}"] { font-family: ${f.familia} !important; }`);
  }
  return reglas.length ? `${reglas.join("\n")}\n` : "";
}

/**
 * SALTOS DE LÍNEA (v0.60): claves de los párrafos editados que llevan Enter.
 * El borde les pone data-n y /tema.css trae la regla. Solo los editados: el
 * texto que trae el sitio de fábrica se queda como lo dibujó el diseño.
 */
export function clavesConSaltos(esquema: Esquema, cambios: Valores): Set<string> {
  return new Set(esquema.campos.filter((c) => c.tipo === "parrafo" && cambios[c.clave]?.includes("\n")).map((c) => c.clave));
}

/**
 * En el celular no se aplica: la línea es más corta y el corte caería en
 * cualquier parte. Un sitio que quiera respetarlos también ahí le pone
 * `white-space: pre-line` a ese texto en su propio CSS.
 */
export const CSS_SALTOS = "@media (min-width: 640px) { [data-c][data-n] { white-space: pre-line; } }\n";
