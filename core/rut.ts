/**
 * RUT chileno (v0.50.6): limpiar, validar el dígito verificador (módulo 11)
 * y dar formato. Sirve en el servidor y en el navegador.
 */

/** «76.123.456-7» / «761234567» / « 76123456-k » → «76123456-7» / «76123456-K», o null. */
export function limpiarRut(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const s = valor.replace(/[.\s-]/g, "").toUpperCase();
  if (!/^\d{7,8}[0-9K]$/.test(s)) return null;
  return `${s.slice(0, -1)}-${s.slice(-1)}`;
}

/** Dígito verificador de un cuerpo de RUT (solo números). */
export function digitoVerificador(cuerpo: string): string {
  let suma = 0;
  let factor = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  return resto === 11 ? "0" : resto === 10 ? "K" : String(resto);
}

/** true si el RUT está bien escrito y su dígito verificador cuadra. */
export function rutValido(valor: unknown): boolean {
  const r = limpiarRut(valor);
  if (!r) return false;
  const [cuerpo, dv] = r.split("-");
  return digitoVerificador(cuerpo) === dv;
}

/** «76123456-7» → «76.123.456-7». Devuelve el texto tal cual si no es un RUT. */
export function formatearRut(valor: unknown): string {
  const r = limpiarRut(valor);
  if (!r) return typeof valor === "string" ? valor : "";
  const [cuerpo, dv] = r.split("-");
  return `${cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}-${dv}`;
}
