/**
 * Prueba mínima del motor de cotización, sin levantar un sitio completo:
 * valida el esquema y comprueba que la plantilla de correo escapa el texto
 * del usuario. Se corre con `npm test` (usa tsx).
 */
import assert from "node:assert/strict";
import { crearEsquemaCotizacion } from "../modulos/cotizacion/esquema";
import {
  asuntoSolicitud,
  cuerpoSolicitud,
} from "../modulos/cotizacion/plantilla-correo";

let pasaron = 0;
function prueba(nombre: string, fn: () => void) {
  fn();
  pasaron++;
  console.log("  ok —", nombre);
}

const categorias = [
  { id: "cocinas", label: "Cocinas" },
  { id: "closets", label: "Closets" },
];
const esquema = crearEsquemaCotizacion(categorias);
const nombresCategoria = { cocinas: "Cocinas", closets: "Closets" };

console.log("Esquema:");

prueba("acepta una cotización válida", () => {
  const r = esquema.safeParse({
    nombre: "Juan Pérez",
    email: "juan@example.com",
    telefono: "+56 9 1234 5678",
    categoria: "cocinas",
    descripcion: "Quiero una cocina a medida para un espacio de 3 metros.",
    aceptaPolitica: true,
    turnstileToken: "token-de-prueba",
  });
  assert.equal(r.success, true);
});

prueba("rechaza descripción muy corta y categoría inválida", () => {
  const r = esquema.safeParse({
    nombre: "Ana",
    email: "ana@example.com",
    categoria: "autos", // no está en la lista
    descripcion: "corta",
    aceptaPolitica: true,
    turnstileToken: "token",
  });
  assert.equal(r.success, false);
  if (!r.success) {
    const errores = r.error.flatten().fieldErrors;
    assert.ok(errores.categoria, "debe marcar categoría");
    assert.ok(errores.descripcion, "debe marcar descripción");
  }
});

prueba("exige aceptar la política", () => {
  const r = esquema.safeParse({
    nombre: "Ana",
    email: "ana@example.com",
    categoria: "cocinas",
    descripcion: "Una descripción suficientemente larga para pasar.",
    aceptaPolitica: false,
    turnstileToken: "token",
  });
  assert.equal(r.success, false);
});

prueba("teléfono vacío es válido (campo opcional)", () => {
  const r = esquema.safeParse({
    nombre: "Ana",
    email: "ana@example.com",
    telefono: "",
    categoria: "closets",
    descripcion: "Una descripción suficientemente larga para pasar.",
    aceptaPolitica: true,
    turnstileToken: "token",
  });
  assert.equal(r.success, true);
});

console.log("Plantilla de correo:");

prueba("escapa HTML malicioso en el nombre", () => {
  const html = cuerpoSolicitud(
    {
      nombre: '<script>alert(1)</script>',
      email: "x@example.com",
      categoria: "cocinas",
      descripcion: "Texto de la solicitud con largo suficiente.",
    },
    {
      nombreSitio: "Mi Taller",
      urlPanel: "https://ejemplo.cl/admin/",
      nombresCategoria,
    }
  );
  assert.ok(!html.includes("<script>alert(1)</script>"), "no debe quedar el <script> crudo");
  assert.ok(html.includes("&lt;script&gt;"), "debe quedar escapado");
});

prueba("el asunto incluye sitio, nombre y categoría", () => {
  const asunto = asuntoSolicitud(
    {
      nombre: "Juan Pérez",
      email: "x@example.com",
      categoria: "cocinas",
      descripcion: "x",
    },
    { nombreSitio: "Mi Taller", nombresCategoria }
  );
  assert.ok(asunto.includes("Mi Taller"));
  assert.ok(asunto.includes("Juan"));
  assert.ok(asunto.includes("Cocinas"));
});

prueba("modo contacto: el correo habla de mensaje, no de presupuesto", () => {
  const datos = { nombre: "Ana", email: "ana@correo.cl", categoria: "cocinas", descripcion: "Hola, quería consultar algo." };
  const html = cuerpoSolicitud(datos, { nombreSitio: "Sasha", urlPanel: "https://x.cl/admin/", nombresCategoria, modo: "contacto" });
  assert.match(html, /Nuevo mensaje desde la página/);
  assert.match(html, /Motivo/);
  assert.doesNotMatch(html, /presupuesto/);
  assert.match(asuntoSolicitud(datos, { nombreSitio: "Sasha", nombresCategoria, modo: "contacto" }), /^Sasha: mensaje de Ana/);
  assert.match(cuerpoSolicitud(datos, { nombreSitio: "Sasha", urlPanel: "https://x.cl/admin/", nombresCategoria }), /Nueva solicitud de presupuesto/);
});

console.log("Correo opcional (correoOpcional: true):");

const esquemaOpcional = crearEsquemaCotizacion(categorias, { correoOpcional: true });
const base = { nombre: "Ana", categoria: "cocinas", descripcion: "Hola, quería consultar algo.", aceptaPolitica: true, turnstileToken: "t" };

prueba("sin la opción, el correo sigue siendo obligatorio", () => {
  const r = esquema.safeParse({ ...base, email: "", telefono: "+56 9 1234 5678" });
  assert.equal(r.success, false);
});

prueba("acepta solo teléfono, con el correo vacío o ausente", () => {
  assert.equal(esquemaOpcional.safeParse({ ...base, email: "", telefono: "+56 9 1234 5678" }).success, true);
  assert.equal(esquemaOpcional.safeParse({ ...base, telefono: "912345678" }).success, true);
});

prueba("acepta solo correo", () => {
  assert.equal(esquemaOpcional.safeParse({ ...base, email: "ana@correo.cl" }).success, true);
});

prueba("sin correo ni teléfono, pide alguno de los dos en el campo correo", () => {
  const r = esquemaOpcional.safeParse({ ...base, email: "", telefono: "" });
  assert.equal(r.success, false);
  if (!r.success) assert.match(String(r.error.flatten().fieldErrors.email), /correo o un teléfono/);
});

prueba("un correo escrito igual debe ser válido", () => {
  assert.equal(esquemaOpcional.safeParse({ ...base, email: "no-es-correo", telefono: "912345678" }).success, false);
});

prueba("correo del aviso sin correo: dice «No indicó» y no trae botón mailto", () => {
  const html = cuerpoSolicitud({ nombre: "Ana", email: "", telefono: "912345678", categoria: "cocinas", descripcion: "Hola, quería consultar algo." },
    { nombreSitio: "Novalis", urlPanel: "https://x.cl/admin/", nombresCategoria, modo: "contacto" });
  assert.doesNotMatch(html, /mailto:/);
  assert.doesNotMatch(html, /Responder por correo/);
  assert.match(html, /No indicó/);
});

prueba("con correo, el aviso mantiene el botón y escapa la dirección", () => {
  const html = cuerpoSolicitud({ nombre: "Ana", email: "ana@correo.cl", categoria: "cocinas", descripcion: "Hola, quería consultar algo." },
    { nombreSitio: "Novalis", urlPanel: "https://x.cl/admin/", nombresCategoria });
  assert.match(html, /mailto:ana@correo\.cl/);
  assert.match(html, /Responder por correo/);
});

// v0.54: cuerpos raros o enormes → 400 (antes, `null` daba un error 500).
await (async () => {
  const { leerJsonAcotado } = await import("../core/seguridad");
  const pedir = (cuerpo: string) => new Request("https://x.cl/api/cotizacion", { method: "POST", body: cuerpo, headers: { "Content-Type": "application/json" } });
  assert.equal(await leerJsonAcotado(pedir("null")), null);
  assert.equal(await leerJsonAcotado(pedir("[]")), null);
  assert.equal(await leerJsonAcotado(pedir("7")), null);
  assert.equal(await leerJsonAcotado(pedir("{malo")), null);
  assert.equal(await leerJsonAcotado(pedir(JSON.stringify({ a: "x".repeat(40000) }))), null, "más de 32 KB");
  assert.deepEqual(await leerJsonAcotado(pedir('{"a":1}')), { a: 1 });
  const { procesarCotizacion } = await import("../modulos/cotizacion/servidor");
  const req = new Request("https://x.cl/api/cotizacion", { method: "POST", body: "null", headers: { "Content-Type": "application/json", Origin: "https://x.cl" } });
  const r = await procesarCotizacion(req, {} as never, { nombreSitio: "X", categorias: [{ id: "a", label: "A" }] } as never);
  assert.equal(r.status, 400);
  pasaron++;
  console.log("  ok — cuerpo null, lista o enorme → 400 (v0.54)");
})();

console.log(`\n${pasaron} pruebas pasaron.`);
