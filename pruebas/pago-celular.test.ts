/**
 * Pagar desde el celular (v0.50.5): el cliente puede pedir el cobro sin
 * irse a la pasarela, y consultar el estado de la orden.
 */
import assert from "node:assert/strict";
import { irAPagar, consultarEstadoOrden } from "../modulos/pago/cliente";
import { qrComoSvg, armarQr } from "../core/qr";
import * as panelQr from "../modulos/panel/qr";

let pasaron = 0;
async function prueba(nombre: string, fn: () => Promise<void> | void) {
  await fn();
  pasaron++;
  console.log(`  ok — ${nombre}`);
}
const fetchOriginal = globalThis.fetch;
let respuesta: unknown = {};
let ultimaUrl = "";
let ultimoCuerpo: Record<string, unknown> = {};
globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
  ultimaUrl = String(url);
  ultimoCuerpo = init?.body ? JSON.parse(String(init.body)) : {};
  return new Response(JSON.stringify(respuesta), { status: 200, headers: { "Content-Type": "application/json" } });
}) as typeof fetch;

console.log("Pagar desde el celular:");

await prueba("con redirigir: false devuelve el enlace y la orden, sin navegar", async () => {
  respuesta = { redirectUrl: "https://www.flow.cl/app/web/pay.php?token=ABC", orden: "ORD123" };
  const r = await irAPagar({ proveedor: "flow" }, { redirigir: false });
  assert.deepEqual(r, { ok: true, url: "https://www.flow.cl/app/web/pay.php?token=ABC", orden: "ORD123" });
  assert.equal(ultimoCuerpo.enCelular, true, "avisa al servidor que es un pago con QR (para que el enlace venza)");
});

await prueba("un enlace que no es de una pasarela conocida se rechaza igual", async () => {
  respuesta = { redirectUrl: "https://flow.cl.sitio-falso.com/pay", orden: "ORD123" };
  const r = await irAPagar({ proveedor: "flow" }, { redirigir: false });
  assert.equal(r.ok, false);
  assert.equal(r.url, undefined);
});

await prueba("consultarEstadoOrden pregunta por la orden y entiende la respuesta", async () => {
  respuesta = { estado: "pagada", orden: "ORD 1/2" };
  assert.equal(await consultarEstadoOrden("ORD 1/2"), "pagada");
  assert.equal(ultimaUrl, "/api/pago/estado?external_reference=ORD%201%2F2");
  respuesta = { estado: "algo-raro" };
  assert.equal(await consultarEstadoOrden("ORD9"), "desconocido");
});

await prueba("el QR de un enlace de pago largo cabe (versión ≤ 10) y el panel sigue usando el mismo", () => {
  const url = "https://www.mercadopago.cl/checkout/v1/redirect?pref_id=1234567890-abcdef12-3456-7890-abcd-ef1234567890";
  assert.ok(armarQr(url));
  assert.ok(qrComoSvg(url, "x")?.startsWith("<svg"));
  assert.equal(panelQr.qrComoSvg, qrComoSvg);
});

globalThis.fetch = fetchOriginal;
console.log(`\n${pasaron} pruebas pasaron.`);
