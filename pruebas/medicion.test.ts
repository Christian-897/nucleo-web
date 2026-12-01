/**
 * Prueba de la medición (v0.46 Google Analytics, v0.47 píxel de Meta): decisión de cookies, que nada se active sin
 * aceptar, eventos de la tienda (carrito, ir a pagar, compra una sola vez) y
 * su traducción a Google Analytics. Se corre con `npm test`.
 */
import assert from "node:assert/strict";

// Navegador mínimo: window con eventos y localStorage en memoria.
const datos = new Map<string, string>();
const ventana = new EventTarget() as EventTarget & Record<string, unknown>;
(globalThis as Record<string, unknown>).window = ventana;
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => datos.get(k) ?? null,
  setItem: (k: string, v: string) => void datos.set(k, String(v)),
  removeItem: (k: string) => void datos.delete(k),
};

const { decisionVigente, guardarDecision, leerDecision, cuandoAcepte, CLAVE_DECISION } = await import("../modulos/medicion/consentimiento");
const { escucharEventos, avisarCompraConfirmada, emitirIniciarCompra, EVENTO_AGREGAR, EVENTO_COMPRA } = await import("../modulos/medicion/eventos");
const { idGoogleAnalyticsValido, eventoParaGoogle } = await import("../modulos/medicion/google-analytics");
const { crearCarrito } = await import("../modulos/carrito/cliente");
const { idPixelMetaValido, eventoParaMeta } = await import("../modulos/medicion/pixel-meta");
const { idClarityValido, eventoParaClarity } = await import("../modulos/medicion/clarity");

let pasaron = 0;
async function prueba(nombre: string, fn: () => Promise<void> | void) {
  await fn();
  pasaron++;
  console.log("  ok —", nombre);
}

console.log("Medición:");

await prueba("decisión: válida, vencida a los 180 días, futura o basura = sin decisión", () => {
  const ahora = Date.parse("2026-11-05T12:00:00Z");
  const d = (dias: number, extra: Record<string, unknown> = {}) =>
    JSON.stringify({ v: 1, medicion: true, fecha: new Date(ahora - dias * 86_400_000).toISOString(), ...extra });
  assert.equal(decisionVigente(d(10), ahora)?.medicion, true);
  assert.equal(decisionVigente(d(181), ahora), null);
  assert.equal(decisionVigente(d(-2), ahora), null, "fecha en el futuro");
  assert.equal(decisionVigente(d(1, { v: 2 }), ahora), null, "otra versión");
  assert.equal(decisionVigente(d(1, { medicion: "si" }), ahora), null);
  assert.equal(decisionVigente("{roto", ahora), null);
  assert.equal(decisionVigente(null, ahora), null);
});

await prueba("nada se activa antes de aceptar; al rechazar después, se apaga", () => {
  datos.clear();
  let activa = 0;
  let apagada = 0;
  cuandoAcepte(() => activa++, () => apagada++);
  assert.equal(activa, 0, "sin decisión no carga nada");
  guardarDecision(false);
  assert.equal(activa, 0, "rechazar no carga nada");
  guardarDecision(true);
  assert.equal(activa, 1);
  guardarDecision(true);
  assert.equal(activa, 1, "aceptar dos veces no carga dos veces");
  guardarDecision(false);
  assert.equal(apagada, 1);
  assert.equal(leerDecision()?.medicion, false);
  assert.ok(datos.get(CLAVE_DECISION)!.includes('"medicion":false'));
  // Una página nueva con la decisión ya tomada: se activa al tiro.
  guardarDecision(true);
  let enPaginaNueva = 0;
  cuandoAcepte(() => enPaginaNueva++);
  assert.equal(enPaginaNueva, 1);
});

await prueba("el carrito avisa al agregar (solo datos del producto) y la cola sirve a quien llega tarde", () => {
  const carrito = crearCarrito({ storageKey: "c-prueba" });
  carrito.agregar({ productoId: "lana~azul", nombre: "Lana · Azul", precio: 3990, cantidad: 2 });
  const vistos: { nombre: string; detalle: unknown }[] = [];
  const dejar = escucharEventos((e) => vistos.push(e));
  assert.equal(vistos.length, 1, "el evento de antes llega desde la cola");
  assert.equal(vistos[0].nombre, EVENTO_AGREGAR);
  assert.deepEqual(vistos[0].detalle, { producto: { productoId: "lana~azul", nombre: "Lana · Azul", precio: 3990, cantidad: 2 } });
  emitirIniciarCompra([{ productoId: "lana~azul", nombre: "Lana · Azul", precio: 3990, cantidad: 2 }], 7980);
  assert.equal(vistos.length, 2, "y los nuevos llegan en vivo");
  dejar();
  carrito.agregar({ productoId: "x", nombre: "X", precio: 1 });
  assert.equal(vistos.length, 2, "dejar de escuchar funciona");
});

await prueba("compra: se avisa UNA vez por orden (aunque recargue) y se rechaza basura", () => {
  const compras: unknown[] = [];
  ventana.addEventListener(EVENTO_COMPRA, (e) => compras.push((e as CustomEvent).detail));
  assert.equal(avisarCompraConfirmada("SA-1234ABCD", 15980), true);
  assert.equal(avisarCompraConfirmada("SA-1234ABCD", 15980), false, "recargar no cuenta otra compra");
  assert.equal(avisarCompraConfirmada("<script>", 1), false);
  assert.equal(avisarCompraConfirmada("SA-OTRA0001", Number.NaN), false);
  // Lleva los productos con que se fue a pagar (los guardó emitirIniciarCompra en la prueba anterior).
  assert.deepEqual(compras, [{ orden: "SA-1234ABCD", monto: 15980, productos: [{ productoId: "lana~azul", nombre: "Lana · Azul", precio: 3990, cantidad: 2 }] }]);
  assert.equal(datos.has("nucleo:compra-en-curso"), false, "se borra al avisar");
  // Sin compra en curso: va sin productos. O se pueden pasar a mano.
  avisarCompraConfirmada("SA-SINDATOS", 100);
  avisarCompraConfirmada("SA-AMANO", 200, [{ productoId: "gato", nombre: "Gato", precio: 200, cantidad: 1 }]);
  assert.deepEqual((compras[1] as { productos: unknown[] }).productos, []);
  assert.equal((compras[2] as { productos: { productoId: string }[] }).productos[0].productoId, "gato");
  // Una compra en curso de hace más de 48 horas no se usa.
  datos.set("nucleo:compra-en-curso", JSON.stringify({ productos: [{ productoId: "viejo", nombre: "V", precio: 1, cantidad: 1 }], fecha: Date.now() - 49 * 3_600_000 }));
  avisarCompraConfirmada("SA-VIEJA", 1);
  assert.deepEqual((compras[3] as { productos: unknown[] }).productos, []);
});

await prueba("Google Analytics: ID válido y eventos traducidos sin datos del comprador", () => {
  assert.ok(idGoogleAnalyticsValido("G-746XN9Y1YV"));
  for (const malo of ["", "UA-1234-1", "G-", "g-abc123", "G-ABC 123", 'G-ABC"><script>', null]) assert.ok(!idGoogleAnalyticsValido(malo), String(malo));
  const p = { productoId: "lana~azul", nombre: "Lana · Azul", precio: 3990, cantidad: 2 };
  assert.deepEqual(eventoParaGoogle({ nombre: EVENTO_AGREGAR, detalle: { producto: p } }), [
    "add_to_cart",
    { currency: "CLP", value: 7980, items: [{ item_id: "lana~azul", item_name: "Lana · Azul", price: 3990, quantity: 2 }] },
  ]);
  const inicio = eventoParaGoogle({ nombre: "nucleo:compra-iniciada", detalle: { productos: [p], total: 9980 } });
  assert.equal(inicio?.[0], "begin_checkout");
  assert.equal(inicio?.[1].value, 9980);
  assert.deepEqual(eventoParaGoogle({ nombre: EVENTO_COMPRA, detalle: { orden: "SA-1", monto: 9980, productos: [] } }), [
    "purchase",
    { transaction_id: "SA-1", currency: "CLP", value: 9980 },
  ]);
  assert.deepEqual(eventoParaGoogle({ nombre: EVENTO_COMPRA, detalle: { orden: "SA-2", monto: 7980, productos: [p] } })?.[1].items, [
    { item_id: "lana~azul", item_name: "Lana · Azul", price: 3990, quantity: 2 },
  ]);
  assert.equal(eventoParaGoogle({ nombre: "otro", detalle: {} }), null);
  assert.equal(eventoParaGoogle({ nombre: EVENTO_AGREGAR, detalle: null }), null);
});

await prueba("píxel de Meta: identificador válido y eventos estándar, con eventID en la compra", () => {
  assert.ok(idPixelMetaValido("2002860303742506"));
  assert.ok(idPixelMetaValido("123456789012345"));
  for (const malo of ["", "12345", "20028603037425067", "2002860303742506 ", "abc123456789012", "<script>", null]) assert.ok(!idPixelMetaValido(malo), String(malo));
  const p = { productoId: "lana~azul", nombre: "Lana · Azul", precio: 3990, cantidad: 2 };
  assert.deepEqual(eventoParaMeta({ nombre: EVENTO_AGREGAR, detalle: { producto: p } }), [
    "AddToCart",
    { content_ids: ["lana~azul"], content_name: "Lana · Azul", content_type: "product", contents: [{ id: "lana~azul", quantity: 2 }], value: 7980, currency: "CLP" },
  ]);
  const inicio = eventoParaMeta({ nombre: "nucleo:compra-iniciada", detalle: { productos: [p, { ...p, productoId: "gato", cantidad: 1 }], total: 12000 } });
  assert.equal(inicio?.[0], "InitiateCheckout");
  assert.equal(inicio?.[1].num_items, 3);
  assert.deepEqual(inicio?.[1].content_ids, ["lana~azul", "gato"]);
  assert.deepEqual(eventoParaMeta({ nombre: EVENTO_COMPRA, detalle: { orden: "SA-1", monto: 9980, productos: [] } }), [
    "Purchase",
    { value: 9980, currency: "CLP", content_type: "product" },
    "SA-1",
  ]);
  assert.deepEqual(eventoParaMeta({ nombre: EVENTO_COMPRA, detalle: { orden: "SA-2", monto: 7980, productos: [p] } })?.[1], {
    value: 7980, currency: "CLP", content_type: "product", content_ids: ["lana~azul"], contents: [{ id: "lana~azul", quantity: 2 }], num_items: 2,
  });
  assert.equal(eventoParaMeta({ nombre: "otro", detalle: {} }), null);
  // Nada del comprador: ni correo, ni teléfono, ni nombre de persona en ningún evento.
  const todo = JSON.stringify([inicio, eventoParaMeta({ nombre: EVENTO_AGREGAR, detalle: { producto: p } })]);
  assert.ok(!/email|correo|phone|telefono|fn|ln/i.test(todo.replace(/content_name/g, "")));
});

await prueba("Clarity: ID válido y la tienda marca las visitas sin datos del comprador", () => {
  assert.equal(idClarityValido("abc12defgh"), true);
  assert.equal(idClarityValido("ABC12DEFGH"), false, "Clarity usa minúsculas");
  assert.equal(idClarityValido("abc"), false);
  assert.equal(idClarityValido("abc12def<h"), false);
  assert.equal(idClarityValido(undefined), false);
  assert.equal(eventoParaClarity({ nombre: EVENTO_AGREGAR, detalle: { producto: { productoId: "x" } } }), "agregar_carrito");
  assert.equal(eventoParaClarity({ nombre: "nucleo:compra-iniciada", detalle: {} }), "ir_a_pagar");
  assert.equal(eventoParaClarity({ nombre: EVENTO_COMPRA, detalle: { orden: "A1", monto: 1 } }), "compra");
  assert.equal(eventoParaClarity({ nombre: "otro", detalle: {} }), null);
});

await prueba("servicios (v0.52): solicitud y contacto en Google, Meta y Clarity, sin datos de la persona", async () => {
  const { avisarSolicitud, avisarContacto, canalDeEnlace, EVENTO_SOLICITUD, EVENTO_CONTACTO } = await import("../modulos/medicion/eventos");
  const vistos: { nombre: string; detalle: unknown }[] = [];
  const dejar = escucharEventos((e) => vistos.push(e));
  avisarSolicitud("Propuesta <script>");
  avisarSolicitud("");
  avisarContacto("whatsapp");
  avisarContacto("fax" as never);
  dejar();
  const nuevos = vistos.filter((e) => e.nombre === EVENTO_SOLICITUD || e.nombre === EVENTO_CONTACTO);
  assert.deepEqual(nuevos.map((e) => e.detalle), [{ tipo: "propuestascript" }, { tipo: "formulario" }, { canal: "whatsapp" }], "tipo limpio; canal desconocido no se emite");
  assert.deepEqual(eventoParaGoogle({ nombre: EVENTO_SOLICITUD, detalle: { tipo: "propuesta" } }), ["generate_lead", { form_name: "propuesta" }]);
  assert.deepEqual(eventoParaGoogle({ nombre: EVENTO_CONTACTO, detalle: { canal: "whatsapp" } }), ["contact", { method: "whatsapp" }]);
  assert.deepEqual(eventoParaMeta({ nombre: EVENTO_SOLICITUD, detalle: { tipo: "contacto" } }), ["Lead", { content_name: "contacto" }]);
  assert.deepEqual(eventoParaMeta({ nombre: EVENTO_CONTACTO, detalle: { canal: "telefono" } }), ["Contact", { content_name: "telefono" }]);
  assert.equal(eventoParaClarity({ nombre: EVENTO_SOLICITUD, detalle: { tipo: "propuesta" } }), "solicitud_propuesta");
  assert.equal(eventoParaClarity({ nombre: EVENTO_CONTACTO, detalle: { canal: "whatsapp" } }), "contacto_whatsapp");
  assert.equal(canalDeEnlace("https://wa.me/56912345678?text=hola"), "whatsapp");
  assert.equal(canalDeEnlace("https://api.whatsapp.com/send?phone=569"), "whatsapp");
  assert.equal(canalDeEnlace("tel:+56912345678"), "telefono");
  assert.equal(canalDeEnlace("MAILTO:contacto@novalis.cl"), "correo");
  assert.equal(canalDeEnlace("https://wa.me.falso.cl/x"), null);
  assert.equal(canalDeEnlace("/contacto/"), null);
});

await prueba("v0.54: lo que pasó ANTES de aceptar no se envía al aceptar", async () => {
  const { avisarSolicitud } = await import("../modulos/medicion/eventos");
  (ventana as unknown as { __nucleoEventos?: unknown[] }).__nucleoEventos = [];
  datos.delete(CLAVE_DECISION); // sin decisión
  avisarSolicitud("antes");
  guardarDecision(true); // acepta
  avisarSolicitud("despues");
  const vistos: string[] = [];
  const dejar = escucharEventos((e) => vistos.push((e.detalle as { tipo?: string }).tipo ?? ""));
  dejar();
  assert.deepEqual(vistos.filter(Boolean), ["despues"]);
});

console.log(`\n${pasaron} pruebas pasaron.`);
