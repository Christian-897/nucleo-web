/**
 * Lógica de la pantalla del panel (PanelAdmin.astro). Sin dependencias.
 * REGLA: lo que llega del servidor se escribe SIEMPRE con textContent o
 * atributos; nunca con innerHTML.
 */
import { agregarFotoProducto, derivarClave, enviar, obtener, reducirFoto, subirFotoBoletin, subirFotoCarrusel, subirFotoCategoria, subirFotoColor } from "../cliente";
import { formatearPrecio } from "../../carrito/formato";
import { ayudaVendidos, textoStock } from "../texto-stock";
import {
  diaCorto,
  dibujarAdaptable,
  graficoComparacion,
  graficoPartes,
  graficoTiempo,
  guardarPreferencia,
  NOMBRES_MES,
  preferencia,
  textoVariacion,
  variacion,
  ventasDelAnio,
  type RangoPanel,
  type ResumenPanel,
  type TipoPartes,
  type TipoTiempo,
} from "./resumen-vista";
import { crearVistaSitio } from "./sitio-vista";
import { crearVistaAyuda } from "./ayuda-vista";
import { qrComoSvg } from "../qr";
import { leerModo, PESTANAS_SOLO_TIENDA, textoSegunModo } from "../modo";
import { IDS_ZONAS, NOMBRES_RETIRO, nombreZona, textoRetiro, textosDespacho, type TarifasDespacho, type ZonaDespacho } from "../../despacho/calculo";

type Vista = "cargando" | "no-disponible" | "instalar" | "invitacion" | "invitacion-vencida" | "entrar" | "codigo" | "resumen" | "productos" | "categorias" | "portada" | "sitio" | "pedidos" | "mensajes" | "resenas" | "suscriptores" | "seguridad";
const PESTANAS: Vista[] = ["resumen", "productos", "categorias", "portada", "sitio", "pedidos", "mensajes", "resenas", "suscriptores", "seguridad"];
const API = "/api/admin";

interface Producto {
  id: string;
  nombre: string;
  precio: number;
  categoria: string;
  tipo: "fisico" | "digital";
  descripcion?: string;
  destacado?: boolean;
  imagen?: string;
  fotos?: string[];
  video?: string;
  disponible: number | null;
  vendidos: number | null;
  colores?: ColorPanel[];
  tituloColores?: "Color" | "Modelo";
  enfoqueColores?: { x: number; y: number };
  subcategoria?: string;
  opciones?: OpcionPanel[];
  tituloOpciones?: string;
  /** Colores que pueden tomar las fotos preparadas en el sitio (v0.38). */
  fotosSitio?: number;
}
interface OpcionPanel {
  id: string;
  nombre: string;
  precio: number | null;
  disponible: number | null;
  vendidos: number | null;
  colores: Record<string, { disponible: number | null; vendidos: number | null } | "no">;
  /** (v0.57) Foto de la opción y de cada color en ella. */
  foto?: string | null;
  fotosColores?: Record<string, string>;
}
interface ColorPanel {
  id: string;
  nombre: string;
  foto?: string;
  mini?: string;
  disponible: number | null;
  vendidos: number | null;
}
interface AjustesFicha {
  miniatura: "completa" | "acercamiento";
  categoria: boolean;
  disponible: boolean;
  cuentaColores: boolean;
  lupa: boolean;
  confianza: boolean;
}
interface Pedido {
  orden: string;
  creado: string;
  estado: string;
  monto: number;
  email: string;
  comprador?: Record<string, unknown>;
  lineas?: { nombre: string; cantidad: number; subtotal: number }[];
  requiereDespacho?: boolean;
  tieneDigitales?: boolean;
  despacho?: { forma: string; costo: number; zona?: string; gratisPorMonto?: boolean; retiro?: { nombre: string; comuna: string } };
  enviado: string | null;
  anulado: { fecha: string; por: string; stockDevuelto: boolean } | null;
  /** Cuándo se le pidió la reseña (v0.45). */
  resenaPedida?: string | null;
}

const raiz = document.querySelector<HTMLElement>("[data-panel]")!;
/** Modo del panel (v0.49): "servicios" esconde lo de tienda y habla de «el sitio». */
const MODO = leerModo(raiz.dataset.modo);
const tm = (texto: string) => textoSegunModo(texto, MODO);
const $ = <T extends Element = HTMLElement>(sel: string, dentro: ParentNode = raiz) => dentro.querySelector<T>(sel)!;
const $$ = <T extends Element = HTMLElement>(sel: string, dentro: ParentNode = raiz) => [...dentro.querySelectorAll<T>(sel)];

// Colores del sitio (CSSOM: permitido por la CSP, a diferencia de style="…").
for (const [dato, variable] of [["acento", "--pa-acento"], ["acentoOscuro", "--pa-acento-oscuro"], ["fondo", "--pa-fondo"], ["tinta", "--pa-tinta"]] as const) {
  const v = raiz.dataset[dato];
  if (v && /^#[0-9a-fA-F]{3,8}$/.test(v)) raiz.style.setProperty(variable, v);
}
// Colores de los gráficos: --pa-serie-1…5 y el año comparado (el segundo).
{
  const lista = (raiz.dataset.graficos ?? "").split(",").filter((x) => /^#[0-9a-fA-F]{3,8}$/.test(x));
  lista.forEach((c, i) => raiz.style.setProperty(`--pa-serie-${i + 1}`, c));
  if (lista[1]) raiz.style.setProperty("--pa-comparacion", lista[1]);
}

function crear<K extends keyof HTMLElementTagNameMap>(tag: K, clase?: string, texto?: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

let temporizadorToast: number | undefined;
function avisar(texto: string) {
  const t = $("[data-toast]");
  t.textContent = texto;
  t.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = window.setTimeout(() => (t.hidden = true), 3500);
}

let vistaActual: Vista = "cargando";
function mostrar(vista: Vista) {
  vistaActual = vista;
  $("[data-toast]").hidden = true;
  for (const s of $$("[data-vista]")) s.hidden = s.dataset.vista !== vista;
  const conSesion = PESTANAS.includes(vista);
  for (const el of $$("[data-solo-sesion]")) el.hidden = !conSesion;
  for (const b of $$<HTMLButtonElement>("[data-tab]")) {
    if (b.dataset.tab === vista) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  const primero = $(`[data-vista="${vista}"] input, [data-vista="${vista}"] h1`);
  if (primero && !conSesion) (primero as HTMLElement).focus?.();
}

function errorDe(form: HTMLElement, texto = "") {
  const e = form.querySelector<HTMLElement>("[data-error]");
  if (e) e.textContent = texto;
}

async function conBoton<T>(form: HTMLFormElement, tarea: () => Promise<T>): Promise<T | undefined> {
  const botones = $$<HTMLButtonElement>("button[type=submit]", form);
  botones.forEach((b) => (b.disabled = true));
  try {
    return await tarea();
  } finally {
    botones.forEach((b) => (b.disabled = false));
  }
}

/** Cualquier 401 en plena sesión = la sesión se cerró (inactividad u otra). */
function siSeCerro(status: number): boolean {
  if (status === 401 && PESTANAS.includes(vistaActual)) {
    cerrarLocal("Tu sesión se cerró. Vuelve a entrar.");
    return true;
  }
  return false;
}

// ─────────────────────────── acceso ───────────────────────────

/**
 * Enlace de invitación: /admin/#invitacion=TOKEN. Va después del "#" para que
 * nunca llegue a los registros del servidor ni a otros sitios; se borra de la
 * barra apenas se lee.
 */
let tokenInvitacion = "";
function leerInvitacion(): string {
  const m = /(?:^#|&)invitacion=([0-9a-f]{64})(?:&|$)/.exec(location.hash);
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  return m ? m[1] : "";
}

async function iniciar() {
  const invitacion = leerInvitacion();
  if (invitacion) {
    tokenInvitacion = invitacion;
    const r = await enviar(`${API}/instalar`, { invitacion, accion: "revisar" });
    return mostrar(r.ok ? "invitacion" : "invitacion-vencida");
  }
  const par = await obtener<{ configurado: boolean; listoParaConfigurar: boolean }>(`${API}/parametros`);
  if (!par.ok) {
    $("[data-no-disponible-texto]").textContent = par.datos.message || "Falta configuración en el servidor.";
    return mostrar("no-disponible");
  }
  if (!par.datos.configurado) {
    if (!par.datos.listoParaConfigurar) {
      $("[data-no-disponible-texto]").textContent =
        "Falta configurar ADMIN_PEPPER y ADMIN_SETUP_TOKEN en Cloudflare. Pídele a quien mantiene el sitio que lo haga.";
      return mostrar("no-disponible");
    }
    return mostrar("instalar");
  }
  const s = await obtener<{ autenticado: boolean; inactividadSegundos: number }>(`${API}/sesion`);
  if (s.ok && s.datos.autenticado) return entrarAlPanel(s.datos.inactividadSegundos);
  mostrar("entrar");
}

$<HTMLFormElement>('[data-form="instalar"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  const d = new FormData(f);
  const usuario = String(d.get("usuario") || "").trim();
  const clave = String(d.get("clave") || "");
  errorDe(f);
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(usuario)) return errorDe(f, "El usuario: 3 a 40 letras, números, punto o guion, sin espacios.");
  if (clave.length < 10) return errorDe(f, "La contraseña debe tener al menos 10 caracteres.");
  if (clave !== d.get("repetir")) return errorDe(f, "Las contraseñas no coinciden.");
  await conBoton(f, async () => {
    const r = await enviar(`${API}/instalar`, { usuario, derivado: await derivarClave(clave, usuario), claveInstalacion: d.get("claveInstalacion") });
    if (!r.ok) return errorDe(f, r.datos.message || "No se pudo crear el usuario.");
    ($('[data-form="entrar"] input[name="usuario"]') as HTMLInputElement).value = usuario;
    mostrar("entrar");
    const aviso = $("[data-aviso-entrar]");
    aviso.textContent = "Usuario creado. Ahora entra con tu contraseña.";
    aviso.hidden = false;
  });
});

$<HTMLFormElement>('[data-form="invitacion"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  const d = new FormData(f);
  const usuario = String(d.get("usuario") || "").trim();
  const clave = String(d.get("clave") || "");
  errorDe(f);
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(usuario)) return errorDe(f, "El usuario: 3 a 40 letras, números, punto o guion, sin espacios.");
  if (clave.length < 10) return errorDe(f, "La contraseña debe tener al menos 10 caracteres.");
  if (clave !== d.get("repetir")) return errorDe(f, "Las contraseñas no coinciden.");
  await conBoton(f, async () => {
    const r = await enviar(`${API}/instalar`, { invitacion: tokenInvitacion, usuario, derivado: await derivarClave(clave, usuario) });
    if (r.status === 410) return mostrar("invitacion-vencida");
    if (!r.ok) return errorDe(f, r.datos.message || "No se pudo crear el usuario.");
    tokenInvitacion = "";
    f.reset();
    ($('[data-form="entrar"] input[name="usuario"]') as HTMLInputElement).value = usuario;
    mostrar("entrar");
    const aviso = $("[data-aviso-entrar]");
    aviso.textContent = "Listo, tu usuario quedó creado. Entra con tu contraseña. Después te recomendamos activar el doble factor en Seguridad.";
    aviso.hidden = false;
  });
});
$("[data-ir-entrar]").addEventListener("click", () => mostrar("entrar"));

$<HTMLFormElement>('[data-form="entrar"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  const d = new FormData(f);
  const usuario = String(d.get("usuario") || "").trim();
  const clave = String(d.get("clave") || "");
  errorDe(f);
  if (!usuario || !clave) return errorDe(f, "Escribe tu usuario y tu contraseña.");
  await conBoton(f, async () => {
    const r = await enviar<{ segundoFactor?: boolean }>(`${API}/entrar`, { usuario, derivado: await derivarClave(clave, usuario) });
    if (!r.ok) return errorDe(f, r.datos.message || "No se pudo entrar.");
    f.reset();
    $("[data-aviso-entrar]").hidden = true;
    if (r.datos.segundoFactor) return mostrar("codigo");
    await iniciar();
  });
});

$<HTMLFormElement>('[data-form="codigo"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  errorDe(f);
  const codigo = String(new FormData(f).get("codigo") || "").trim();
  await conBoton(f, async () => {
    const r = await enviar<{ fueRespaldo: boolean; respaldosRestantes: number }>(`${API}/segundo-factor`, { codigo });
    if (r.status === 440) {
      mostrar("entrar");
      return avisar(r.datos.message || "Se venció el tiempo. Vuelve a entrar.");
    }
    if (!r.ok) return errorDe(f, r.datos.message || "Código incorrecto.");
    f.reset();
    if (r.datos.fueRespaldo) avisar(`Usaste un código de respaldo. Te quedan ${r.datos.respaldosRestantes}.`);
    await iniciar();
  });
});
$("[data-volver-entrar]").addEventListener("click", () => mostrar("entrar"));

function cerrarLocal(mensaje?: string) {
  detenerInactividad();
  const aviso = $("[data-aviso-entrar]");
  aviso.textContent = mensaje ?? "";
  aviso.hidden = !mensaje;
  ($("[data-editor]") as HTMLDialogElement).close();
  ($("[data-editor-diapo]") as HTMLDialogElement).close();
  ($("[data-editor-categoria]") as HTMLDialogElement).close();
  $("[data-construccion-banda]").hidden = true;
  ($("[data-ayuda]") as HTMLDialogElement).close();
  mostrar("entrar");
}

$("[data-salir]").addEventListener("click", async () => {
  await enviar(`${API}/salir`, {});
  cerrarLocal("Cerraste sesión.");
});

for (const b of $$<HTMLButtonElement>("[data-tab]")) {
  b.addEventListener("click", () => abrirPestana(b.dataset.tab as Vista));
}

async function abrirPestana(v: Vista) {
  // En modo servicios no existen las pestañas de tienda (un enlace viejo o la ayuda no deben abrirlas).
  if (MODO === "servicios" && (PESTANAS_SOLO_TIENDA as readonly string[]).includes(v)) v = "resumen";
  mostrar(v);
  if (v === "resumen") {
    void cargarRevision();
    void cargarConstruccion();
    if (!$("[data-pagos]").hidden) void cargarPagos();
    await cargarResumen();
  }
  if (v === "productos") await cargarProductos();
  if (v === "portada") await cargarPortada();
  if (v === "categorias") await cargarCategorias();
  if (v === "sitio") await vistaSitio.cargar();
  if (v === "pedidos") {
    if (!$("[data-despacho-caja]").hidden) void cargarDespacho();
    await cargarPedidos();
  }
  if (v === "mensajes") await cargarMensajes();
  if (v === "resenas") await cargarResenas();
  if (v === "suscriptores") await cargarSuscriptores();
  if (v === "seguridad") await cargarSeguridad();
}

// ─── ayuda (botón "? Ayuda" arriba y "?" en cada sección) ───
const ayuda = crearVistaAyuda({ raiz, irA: async (p) => { await abrirPestana(p as Vista); } });
$("[data-ayuda-abrir]").addEventListener("click", () => ayuda.abrir());

async function entrarAlPanel(segundos: number) {
  iniciarInactividad(segundos);
  // La banda de "modo construcción" se ve en todas las pestañas.
  void cargarConstruccion();
  // La burbuja de "Mensajes" se ve desde que entra, sin abrir la pestaña.
  if (!$('[data-tab="mensajes"]').hidden) void cargarMensajes(true);
  if (!$('[data-tab="resenas"]').hidden) void cargarResenas(true);
  await abrirPestana("resumen");
}

// ─────────────────────────── inactividad ───────────────────────────
// El servidor cierra la sesión por su cuenta; esto avisa antes y evita
// que alguien encuentre el panel abierto en un computador desatendido.

let plazo = 30 * 60;
let ultimaActividad = Date.now();
let ultimoAviso = 0;
let reloj: number | undefined;
const avisoInactividad = () => $("[data-aviso-inactividad]") as HTMLDialogElement;

function huboActividad() {
  ultimaActividad = Date.now();
}
for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(ev, huboActividad, { passive: true });

function iniciarInactividad(segundos: number) {
  plazo = segundos || plazo;
  ultimaActividad = Date.now();
  clearInterval(reloj);
  reloj = window.setInterval(async () => {
    const ahora = Date.now();
    const restante = ultimaActividad + plazo * 1000 - ahora;
    if (restante <= 0) {
      avisoInactividad().close();
      await enviar(`${API}/salir`, {});
      return cerrarLocal("Cerramos tu sesión por inactividad.");
    }
    if (restante <= 60_000 && !avisoInactividad().open) avisoInactividad().showModal();
    // Con actividad reciente, se avisa al servidor (como mucho una vez por minuto).
    if (ahora - ultimaActividad < 60_000 && ahora - ultimoAviso > 60_000) {
      ultimoAviso = ahora;
      const r = await enviar(`${API}/actividad`, {});
      siSeCerro(r.status);
    }
  }, 10_000);
}
function detenerInactividad() {
  clearInterval(reloj);
  if (avisoInactividad().open) avisoInactividad().close();
}
$("[data-seguir]").addEventListener("click", async () => {
  huboActividad();
  ultimoAviso = Date.now();
  avisoInactividad().close();
  const r = await enviar(`${API}/actividad`, {});
  siSeCerro(r.status);
});

// ─────────────────────────── productos ───────────────────────────

let productos: Producto[] = [];
let categorias: { id: string; nombre: string; subcategorias?: { id: string; nombre: string }[] }[] = [];

async function cargarProductos() {
  const r = await obtener<{ productos: Producto[]; categorias: { id: string; nombre: string; subcategorias?: { id: string; nombre: string }[] }[]; ajustesFicha?: AjustesFicha; vistaListas?: VistaListasPanel; maximoColores?: number; productosSitio?: ProductoSitio[] }>(`${API}/productos`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudieron cargar los productos.");
  productos = r.datos.productos;
  categorias = r.datos.categorias;
  if (r.datos.maximoColores) maximoColores = r.datos.maximoColores;
  if (r.datos.ajustesFicha) pintarAjustesFicha(r.datos.ajustesFicha);
  if (r.datos.vistaListas) pintarVistaListas(r.datos.vistaListas);
  const filtro = $<HTMLSelectElement>("[data-filtro-categoria]");
  const elegida = filtro.value;
  filtro.replaceChildren(new Option("Todas", ""), ...categorias.map((c) => new Option(c.nombre, c.id)));
  filtro.value = elegida;
  $<HTMLSelectElement>("[data-editor-categorias]").replaceChildren(...categorias.map((c) => new Option(c.nombre, c.id)));
  pintarProductos();
  pintarFotosSitioTodos();
  pintarProductosSitio(r.datos.productosSitio ?? []);
}

// ─── productos nuevos preparados en el sitio (v0.42) ───

interface ProductoSitio { id: string; nombre: string; categoria: string }
let productosSitio: ProductoSitio[] = [];

function pintarProductosSitio(lista: ProductoSitio[]) {
  productosSitio = lista;
  $("[data-productos-sitio]").hidden = lista.length === 0;
  const n = lista.length;
  $("[data-productos-sitio-texto]").textContent = n === 1 ? "Hay un producto nuevo preparado:" : `Hay ${n} productos nuevos preparados:`;
  $("[data-productos-sitio-nombres]").textContent = lista.map((p) => `«${p.nombre}»`).join(", ") + ".";
}

async function accionProductosSitio(accion: "productos-sitio" | "descartar-productos-sitio", boton: HTMLButtonElement) {
  const ids = productosSitio.map((p) => p.id);
  if (!ids.length) return;
  if (accion === "descartar-productos-sitio" && !confirm("¿No agregar estos productos? El aviso no volverá a aparecer para ellos.")) return;
  boton.disabled = true;
  try {
    const r = await enviar<{ agregados?: number }>(`${API}/productos`, { accion, ids });
    if (siSeCerro(r.status)) return;
    if (!r.ok) return avisar((r.datos as { message?: string }).message || "No se pudo completar.");
    avisar(accion === "productos-sitio"
      ? `Listo: ${r.datos.agregados ?? 0} ${(r.datos.agregados ?? 0) === 1 ? "producto agregado" : "productos agregados"}. Revisa su precio y unidades.`
      : "Listo: no se agregarán.");
    await cargarProductos();
  } finally {
    boton.disabled = false;
  }
}
$<HTMLButtonElement>("[data-productos-sitio-agregar]").addEventListener("click", (e) => void accionProductosSitio("productos-sitio", e.currentTarget as HTMLButtonElement));
$<HTMLButtonElement>("[data-productos-sitio-descartar]").addEventListener("click", (e) => void accionProductosSitio("descartar-productos-sitio", e.currentTarget as HTMLButtonElement));

// ─── subcategoría del producto (v0.39) ───

function pintarSubcategoriasEditor(elegida: string) {
  const cat = $<HTMLSelectElement>("[data-editor-categorias]").value;
  const subs = categorias.find((c) => c.id === cat)?.subcategorias ?? [];
  const sel = $<HTMLSelectElement>("[data-editor-subcategorias]");
  sel.replaceChildren(new Option("Sin subcategoría", ""), ...subs.map((x) => new Option(x.nombre, x.id)));
  sel.value = subs.some((x) => x.id === elegida) ? elegida : "";
  $("[data-editor-subcat-caja]").hidden = subs.length === 0;
}
$<HTMLSelectElement>("[data-editor-categorias]").addEventListener("change", () => pintarSubcategoriasEditor(""));

// ─── fotos de colores preparadas en el sitio (v0.38) ───

const fraseFotos = (n: number, productosN?: number) =>
  `Hay ${n} ${n === 1 ? "foto de color preparada" : "fotos de colores preparadas"}${productosN && productosN > 1 ? ` para ${productosN} productos` : productosN === 1 ? " para un producto" : ""}.`;

function pintarFotosSitioTodos() {
  const conFotos = productos.filter((p) => (p.fotosSitio ?? 0) > 0);
  const total = conFotos.reduce((n, p) => n + (p.fotosSitio ?? 0), 0);
  $("[data-fotos-sitio-todos]").hidden = total === 0;
  $("[data-fotos-sitio-todos-texto]").textContent = fraseFotos(total, conFotos.length);
}

async function usarFotosSitio(id: string, boton: HTMLButtonElement): Promise<boolean> {
  boton.disabled = true;
  try {
    const r = await enviar<{ cambios: number; productos: number }>(`${API}/productos`, { accion: "fotos-sitio", id });
    if (siSeCerro(r.status)) return false;
    if (!r.ok) {
      avisar(r.datos.message || "No se pudieron poner las fotos.");
      return false;
    }
    avisar(r.datos.cambios ? `Listo: ${r.datos.cambios} ${r.datos.cambios === 1 ? "foto puesta" : "fotos puestas"}. La tienda se actualiza en unos segundos.` : "No había fotos nuevas que poner.");
    await cargarProductos();
    return true;
  } finally {
    boton.disabled = false;
  }
}

$<HTMLButtonElement>("[data-fotos-sitio-todos-usar]").addEventListener("click", (e) => void usarFotosSitio("todos", e.currentTarget as HTMLButtonElement));

$<HTMLButtonElement>("[data-colores-sitio-usar]").addEventListener("click", async (e) => {
  const id = editando?.id;
  if (!id) return;
  if (firmaColores() !== coloresOriginal) {
    $("[data-error-colores]").textContent = "Primero guarda o cancela los cambios de colores, y después usa las fotos preparadas.";
    return;
  }
  if (await usarFotosSitio(id, e.currentTarget as HTMLButtonElement)) {
    const p = productos.find((x) => x.id === id) ?? null;
    editando = p;
    abrirColores(p);
  }
});

function pintarProductos() {
  const texto = $<HTMLInputElement>("[data-buscar-producto]").value.trim().toLowerCase();
  const cat = $<HTMLSelectElement>("[data-filtro-categoria]").value;
  const visibles = productos.filter((p) => (!cat || p.categoria === cat) && (!texto || p.nombre.toLowerCase().includes(texto)));
  const destacados = productos.filter((p) => p.destacado).length;
  const maximo = Number(raiz.dataset.maxDestacados || "0");
  $("[data-resumen-productos]").textContent =
    `${visibles.length} de ${productos.length} productos · ${destacados} destacados` +
    (maximo && destacados > maximo ? ` (en el inicio se ven los ${maximo} más recientes)` : "");
  const nombreCat = new Map(categorias.map((c) => [c.id, c.nombre]));
  $("[data-lista-productos]").replaceChildren(
    ...visibles.map((p) => {
      const li = crear("li", "pa-fila");
      const img = crear("img");
      img.src = p.imagen || p.colores?.[0]?.mini || p.colores?.[0]?.foto || "";
      img.alt = "";
      img.width = 64;
      img.height = 64;
      img.loading = "lazy";
      const info = crear("div");
      const nombre = crear("div", "pa-fila__nombre", p.nombre);
      const datos = crear("div", "pa-fila__datos");
      const stock = textoStock(p.disponible, p.vendidos);
      datos.append(
        crear("span", "", formatearPrecio(p.precio)),
        crear("span", "", nombreCat.get(p.categoria) ?? p.categoria),
        crear("span", stock.agotado ? "pa-etiqueta pa-etiqueta--alerta" : "pa-etiqueta", stock.disponible)
      );
      if (stock.vendidos) {
        const v = crear("span", "pa-etiqueta pa-etiqueta--suave", stock.vendidos);
        v.title = "Desde el último ajuste de stock";
        datos.append(v);
      }
      if (p.tipo === "digital") datos.append(crear("span", "pa-etiqueta pa-etiqueta--acento", "Digital"));
      if (p.destacado) datos.append(crear("span", "pa-etiqueta pa-etiqueta--ok", "Destacado"));
      if (p.video) datos.append(crear("span", "pa-etiqueta pa-etiqueta--suave", "Con video"));
      if (p.colores?.length) datos.append(crear("span", "pa-etiqueta pa-etiqueta--acento", `${p.colores.length} ${p.colores.length === 1 ? (p.tituloColores ?? "Color").toLowerCase() : p.tituloColores === "Modelo" ? "modelos" : "colores"}`));
      if (p.opciones?.length) datos.append(crear("span", "pa-etiqueta pa-etiqueta--acento", `${(p.tituloOpciones ?? "Tamaño")}: ${p.opciones.map((o) => o.nombre).join(" · ")}`));
      if (!p.imagen && !p.colores?.length) datos.append(crear("span", "pa-etiqueta pa-etiqueta--alerta", "Sin foto"));
      info.append(nombre, datos);
      const botones = crear("div", "pa-fila__botones");
      const editar = crear("button", "pa-boton pa-boton--chico", "Editar");
      editar.type = "button";
      editar.dataset.guia = "editar-producto";
      editar.addEventListener("click", () => abrirEditor(p));
      const ver = crear("a", "pa-boton pa-boton--suave pa-boton--chico", "Ver");
      ver.href = `/producto/${encodeURIComponent(p.id)}/`;
      ver.target = "_blank";
      ver.rel = "noopener";
      const borrar = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Eliminar");
      borrar.type = "button";
      borrar.dataset.guia = "eliminar-producto";
      borrar.addEventListener("click", () => eliminarProducto(p));
      botones.append(editar, ver, borrar);
      li.append(img, info, botones);
      return li;
    })
  );
}
$("[data-buscar-producto]").addEventListener("input", pintarProductos);
$("[data-filtro-categoria]").addEventListener("change", pintarProductos);

async function eliminarProducto(p: Producto) {
  if (!confirm(`¿Eliminar "${p.nombre}"? Dejará de verse en la tienda.`)) return;
  const r = await enviar(`${API}/productos`, { accion: "eliminar", id: p.id });
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo eliminar.");
  avisar("Producto eliminado. La tienda se actualiza en unos segundos.");
  await cargarProductos();
}

const editor = () => $("[data-editor]") as HTMLDialogElement;
const formProducto = () => $<HTMLFormElement>('[data-form="producto"]');
let editando: Producto | null = null;

/** Fotos del editor: las ya guardadas (url) y las nuevas que se suben al Guardar (archivo). */
interface FotoEditor {
  url: string;
  archivo?: File;
}
const MAXIMO_FOTOS = 20;
let fotosEditor: FotoEditor[] = [];
let fotosOriginales: string[] = [];

function soltarVistasPrevias() {
  for (const f of fotosEditor) if (f.archivo) URL.revokeObjectURL(f.url);
}

function pintarFotosEditor() {
  const lista = $("[data-editor-fotos]");
  const total = fotosEditor.length;
  lista.replaceChildren(
    ...fotosEditor.map((f, i) => {
      const li = crear("li");
      const img = crear("img");
      img.src = f.url;
      img.alt = i === 0 ? "Foto principal" : `Foto ${i + 1}`;
      img.width = 96;
      img.height = 96;
      li.append(img);
      if (i === 0) li.append(crear("span", "pa-fotos__principal", "Principal"));
      const botones = crear("div", "pa-fotos__botones");
      const boton = (texto: string, etiqueta: string, accion: () => void, desactivado = false) => {
        const b = crear("button", "", texto);
        b.type = "button";
        b.title = etiqueta;
        b.setAttribute("aria-label", etiqueta);
        b.disabled = desactivado;
        b.addEventListener("click", accion);
        return b;
      };
      const mover = (a: number, b: number) => {
        [fotosEditor[a], fotosEditor[b]] = [fotosEditor[b], fotosEditor[a]];
        pintarFotosEditor();
      };
      botones.append(
        boton("◀", `Mover la foto ${i + 1} a la izquierda`, () => mover(i, i - 1), i === 0),
        boton("✕", `Quitar la foto ${i + 1}`, () => {
          const [quitada] = fotosEditor.splice(i, 1);
          if (quitada.archivo) URL.revokeObjectURL(quitada.url);
          pintarFotosEditor();
        }),
        boton("▶", `Mover la foto ${i + 1} a la derecha`, () => mover(i, i + 1), i === total - 1)
      );
      li.append(botones);
      return li;
    })
  );
  $("[data-editor-cuenta]").textContent = `(${total} de ${MAXIMO_FOTOS})`;
  $("[data-editor-agregar]").hidden = total >= MAXIMO_FOTOS;
}

function abrirEditor(p: Producto | null) {
  editando = p;
  const f = formProducto();
  f.reset();
  errorDe(f);
  $$("[data-error-campo]", f).forEach((e) => (e.textContent = ""));
  $$("[aria-invalid]", f).forEach((e) => e.removeAttribute("aria-invalid"));
  $("[data-error-foto]").textContent = "";
  $("[data-editor-titulo]").textContent = p ? "Editar producto" : "Nuevo producto";
  const campo = (n: string) => f.elements.namedItem(n) as HTMLInputElement;
  campo("nombre").value = p?.nombre ?? "";
  campo("precio").value = p ? String(p.precio) : "";
  campo("disponible").value = p?.disponible === null || !p ? "" : String(p.disponible);
  $("[data-editor-vendidos]").textContent = p ? ayudaVendidos(p.disponible, p.vendidos) : "";
  (f.elements.namedItem("categoria") as HTMLSelectElement).value = p?.categoria ?? categorias[0]?.id ?? "";
  pintarSubcategoriasEditor(p?.subcategoria ?? "");
  for (const r of $$<HTMLInputElement>('input[name="tipo"]', f)) r.checked = r.value === (p?.tipo ?? "fisico");
  (f.elements.namedItem("descripcion") as HTMLTextAreaElement).value = p?.descripcion ?? "";
  campo("destacado").checked = Boolean(p?.destacado);
  campo("video").value = p?.video ? `https://youtu.be/${p.video}` : "";
  soltarVistasPrevias();
  fotosOriginales = p ? [...(p.imagen ? [p.imagen] : []), ...(p.fotos ?? [])] : [];
  fotosEditor = fotosOriginales.map((url) => ({ url }));
  pintarFotosEditor();
  abrirColores(p);
  abrirOpciones(p);
  editor().showModal();
  campo("nombre").focus();
}
$("[data-nuevo-producto]").addEventListener("click", () => abrirEditor(null));
$("[data-cerrar-editor]").addEventListener("click", () => editor().close());
editor().addEventListener("close", () => {
  soltarVistasPrevias();
  soltarVistasColores();
});

$<HTMLInputElement>("[data-editor-archivo]").addEventListener("change", async (e) => {
  const input = e.currentTarget as HTMLInputElement;
  const archivos = [...(input.files ?? [])];
  input.value = "";
  const error = $("[data-error-foto]");
  error.textContent = "";
  if (!archivos.length) return;
  const libres = MAXIMO_FOTOS - fotosEditor.length;
  if (archivos.length > libres) error.textContent = `Solo caben ${libres} fotos más (máximo ${MAXIMO_FOTOS}). Se agregaron las primeras.`;
  const malas: string[] = [];
  for (const [n, archivo] of archivos.slice(0, libres).entries()) {
    $("[data-editor-cuenta]").textContent = `(preparando ${n + 1} de ${Math.min(archivos.length, libres)}…)`;
    try {
      // Galería: 1200 px y hasta ~400 KB, para que quepan muchas fotos en el almacén gratis.
      const lista = await reducirFoto(archivo, 1200, 400 * 1024);
      fotosEditor.push({ url: URL.createObjectURL(lista), archivo: lista });
    } catch {
      malas.push(archivo.name);
    }
  }
  if (malas.length) error.textContent = `No pudimos usar: ${malas.join(", ")}. Usa fotos JPG, PNG o WebP.`;
  pintarFotosEditor();
});

formProducto().addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  const d = new FormData(f);
  errorDe(f);
  $$("[data-error-campo]", f).forEach((x) => (x.textContent = ""));
  $$("[aria-invalid]", f).forEach((x) => x.removeAttribute("aria-invalid"));
  const producto = {
    id: editando?.id,
    nombre: String(d.get("nombre") || ""),
    precio: String(d.get("precio") || "").replace(/[.\s$]/g, ""),
    disponible: String(d.get("disponible") || "").trim(),
    categoria: String(d.get("categoria") || ""),
    subcategoria: String(d.get("subcategoria") || ""),
    tipo: String(d.get("tipo") || ""),
    descripcion: String(d.get("descripcion") || ""),
    destacado: d.get("destacado") === "on",
    video: String(d.get("video") || "").trim(),
  };
  await conBoton(f, async () => {
    const r = await enviar<{ producto: Producto; errores?: Record<string, string> }>(`${API}/productos`, {
      accion: "guardar",
      producto: { ...producto, precio: Number(producto.precio), disponible: producto.disponible === "" ? null : Number(producto.disponible) },
    });
    if (siSeCerro(r.status)) return;
    if (!r.ok) {
      for (const [campo, texto] of Object.entries(r.datos.errores ?? {})) {
        const lugar = f.querySelector<HTMLElement>(`[data-error-campo="${campo}"]`);
        if (lugar) lugar.textContent = texto;
        f.querySelector(`[name="${campo}"]`)?.setAttribute("aria-invalid", "true");
      }
      return errorDe(f, r.datos.message || "No se pudo guardar.");
    }
    const id = r.datos.producto.id;
    const errorFoto = $("[data-error-foto]");
    // 1) Sube las fotos nuevas, una por una (cada una se suma al final).
    const nuevas = fotosEditor.filter((x) => x.archivo);
    for (const [n, foto] of nuevas.entries()) {
      errorFoto.textContent = `Subiendo foto ${n + 1} de ${nuevas.length}…`;
      const subida = await agregarFotoProducto(id, foto.archivo!);
      if (siSeCerro(subida.status)) return;
      if (!subida.ok) {
        errorFoto.textContent = `${subida.datos.message || "Una foto no se pudo subir."} Las demás quedaron guardadas: revisa y vuelve a Guardar cambios.`;
        await cargarProductos();
        editando = productos.find((p) => p.id === id) ?? null;
        return;
      }
      URL.revokeObjectURL(foto.url);
      foto.url = subida.datos.fotos[subida.datos.fotos.length - 1];
      delete foto.archivo;
    }
    errorFoto.textContent = "";
    // 2) Orden final (y las quitadas): solo si algo cambió.
    const final = fotosEditor.map((x) => x.url);
    if (nuevas.length || final.join("|") !== fotosOriginales.join("|")) {
      const o = await enviar(`${API}/productos`, { accion: "fotos", id, fotos: final });
      if (siSeCerro(o.status)) return;
      if (!o.ok) {
        errorFoto.textContent = o.datos.message || "El producto se guardó, pero no el orden de las fotos.";
        await cargarProductos();
        return;
      }
    }
    // 3) Colores: sube las fotos nuevas (grande y miniatura) y guarda la lista, solo si algo cambió.
    if (firmaColores() !== coloresOriginal) {
      const errorC = $("[data-error-colores]");
      // Puede cambiar la foto grande, la miniatura (el cuadrito) o las dos (v0.44.1).
      const pendientes = coloresEditor.filter((c) => c.archivoFoto || c.archivoMini);
      for (const [n, c] of pendientes.entries()) {
        errorC.textContent = `Subiendo ${n + 1} de ${pendientes.length}…`;
        const a = c.archivoFoto ? await subirFotoColor(id, c.archivoFoto) : null;
        if (a && siSeCerro(a.status)) return;
        const b = c.archivoMini && (!a || a.ok) ? await subirFotoColor(id, c.archivoMini) : null;
        if (b && siSeCerro(b.status)) return;
        const fallo = [a, b].find((x) => x && !x.ok);
        if (fallo) {
          errorC.textContent = `${fallo.datos.message || "Una foto no se pudo subir."} Revisa y vuelve a Guardar cambios.`;
          return;
        }
        if (c.vista.startsWith("blob:")) URL.revokeObjectURL(c.vista);
        if (a) c.foto = a.datos.imagen;
        if (b) c.mini = b.datos.imagen;
        c.vista = c.mini ?? c.foto ?? "";
        delete c.archivoFoto;
        delete c.archivoMini;
      }
      const rc = await enviar<{ producto: Producto }>(`${API}/productos`, {
        accion: "colores",
        id,
        titulo: $<HTMLSelectElement>("[data-colores-titulo]").value,
        enfoque: enfoqueColores,
        colores: coloresEditor.map((c) => ({
          id: c.id,
          nombre: c.nombre.trim(),
          disponible: c.disponible.trim() === "" ? null : Number(c.disponible),
          foto: c.foto,
          mini: c.mini,
        })),
      });
      if (siSeCerro(rc.status)) return;
      if (!rc.ok) {
        errorC.textContent = rc.datos.message || "No se pudieron guardar los colores.";
        // El producto ya existe: lo que siga, se guarda como edición.
        editando = { ...(editando ?? (r.datos.producto as Producto)), id } as Producto;
        return;
      }
      errorC.textContent = "";
    }
    // 4) Opciones (tamaños…): solo si algo cambió. Van después de los colores porque usan sus ids.
    if (firmaOpciones() !== opcionesOriginal) {
      const errorO = $("[data-error-opciones]");
      // Fotos nuevas de las opciones (v0.57): se suben primero, como las de los colores.
      const porSubir = opcionesEditor.flatMap((o) => [
        ...(o.archivoFoto ? [{ o, color: undefined as string | undefined, archivo: o.archivoFoto }] : []),
        ...Object.entries(o.archivos).map(([color, archivo]) => ({ o, color: color as string | undefined, archivo })),
      ]);
      for (const [n, x] of porSubir.entries()) {
        errorO.textContent = `Subiendo foto ${n + 1} de ${porSubir.length}…`;
        const subida = await subirFotoColor(id, x.archivo);
        if (siSeCerro(subida.status)) return;
        if (!subida.ok) {
          errorO.textContent = `${subida.datos.message || "Una foto no se pudo subir."} Revisa y vuelve a Guardar cambios.`;
          return;
        }
        if (x.color === undefined) {
          x.o.foto = subida.datos.imagen;
          delete x.o.archivoFoto;
        } else {
          x.o.fotosColores[x.color] = subida.datos.imagen;
          delete x.o.archivos[x.color];
        }
      }
      errorO.textContent = "";
      const ro = await enviar<{ producto: Producto }>(`${API}/productos`, {
        accion: "opciones",
        id,
        titulo: $<HTMLInputElement>("[data-opciones-titulo]").value,
        opciones: opcionesEditor.map((o) => ({
          id: o.id,
          nombre: o.nombre.trim(),
          precio: o.precio.trim() === "" ? null : o.precio.trim(),
          disponible: o.disponible.trim() === "" ? null : Number(o.disponible),
          colores: Object.fromEntries(Object.entries(o.colores).map(([c, v]) => [c, v === "no" ? "no" : v.trim() === "" ? null : Number(v)])),
          foto: o.foto || null,
          fotosColores: o.fotosColores,
        })),
      });
      if (siSeCerro(ro.status)) return;
      if (!ro.ok) {
        errorO.textContent = ro.datos.message || "No se pudieron guardar las opciones.";
        editando = { ...(editando ?? (r.datos.producto as Producto)), id } as Producto;
        return;
      }
      errorO.textContent = "";
    }
    fotosEditor = [];
    editor().close();
    avisar("Guardado. La tienda se actualiza en unos segundos.");
    await cargarProductos();
  });
});

// ─── colores del producto (editor) ───

interface ColorEditor {
  id?: string;
  nombre: string;
  disponible: string;
  vendidos: number | null;
  foto?: string;
  mini?: string;
  archivoFoto?: File;
  archivoMini?: File;
  /** Lo que se muestra: la miniatura guardada o la vista previa local. */
  vista: string;
}
let maximoColores = 100;
let coloresEditor: ColorEditor[] = [];
let coloresOriginal = "";
let enfoqueColores = { x: 50, y: 50 };

function firmaColores(): string {
  return JSON.stringify({
    t: $<HTMLSelectElement>("[data-colores-titulo]").value,
    e: enfoqueColores,
    c: coloresEditor.map((c) => [c.id ?? "", c.nombre.trim(), c.disponible.trim(), c.foto ?? "", c.mini ?? "", c.archivoFoto ? "nuevo" : "", c.archivoMini ? "nueva-mini" : ""]),
  });
}

function soltarVistasColores() {
  for (const c of coloresEditor) if (c.vista.startsWith("blob:")) URL.revokeObjectURL(c.vista);
}

/** "Azul rey.jpg" → "Azul rey"; las fotos de WhatsApp o cámara (IMG-2026…) → "Color 3". */
function nombreDeArchivo(nombre: string, n: number): string {
  const limpio = nombre.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_]+/g, " ").trim();
  if (!limpio || /^(img|dsc|pxl|photo|foto|image|wa)[-_ ]?\d/i.test(limpio) || /^\d+$/.test(limpio) || /^IMG-\d{8}-WA\d+/i.test(limpio)) return `Color ${n}`;
  return limpio.slice(0, 40);
}

function totalColores(): string {
  if (!coloresEditor.length) return "";
  if (coloresEditor.some((c) => c.disponible.trim() === "")) return "";
  return String(coloresEditor.reduce((n, c) => n + (Number(c.disponible) || 0), 0));
}

function pintarColores() {
  const lista = $("[data-colores-lista]");
  const total = coloresEditor.length;
  lista.replaceChildren(
    ...coloresEditor.map((c, i) => {
      const li = crear("li", "pa-variante");
      const img = crear("img");
      img.src = c.vista;
      img.alt = `Miniatura de ${c.nombre || `color ${i + 1}`}`;
      img.width = 64;
      img.height = 64;
      const nombre = crear("input");
      nombre.value = c.nombre;
      nombre.maxLength = 40;
      nombre.setAttribute("aria-label", `Nombre del color ${i + 1}`);
      nombre.addEventListener("input", () => {
        c.nombre = nombre.value;
        img.alt = `Miniatura de ${c.nombre}`;
      });
      const disp = crear("input");
      disp.value = c.disponible;
      disp.inputMode = "numeric";
      disp.placeholder = "Sin límite";
      disp.setAttribute("aria-label", `Unidades de ${c.nombre || `color ${i + 1}`}`);
      // Con opciones (tamaños), las unidades van por combinación en la sección de abajo.
      if (opcionesEditor.length) {
        disp.disabled = true;
        disp.placeholder = "Por opción ↓";
      }
      disp.addEventListener("input", () => {
        c.disponible = disp.value;
        pintarTotalColores();
      });
      const botones = crear("div", "pa-variante__botones");
      const boton = (texto: string, etiqueta: string, accion: () => void, desactivado = false) => {
        const b = crear("button", "pa-boton pa-boton--suave pa-boton--chico", texto);
        b.type = "button";
        b.title = etiqueta;
        b.setAttribute("aria-label", etiqueta);
        b.disabled = desactivado;
        b.addEventListener("click", accion);
        return b;
      };
      const mover = (a: number, b: number) => {
        [coloresEditor[a], coloresEditor[b]] = [coloresEditor[b], coloresEditor[a]];
        pintarColores();
      };
      const cambiar = crear("label", "pa-boton pa-boton--suave pa-boton--chico pa-archivo", "Cambiar foto");
      const archivo = crear("input");
      archivo.type = "file";
      archivo.accept = "image/jpeg,image/png,image/webp";
      archivo.addEventListener("change", async () => {
        const f = archivo.files?.[0];
        archivo.value = "";
        if (!f) return;
        const listo = await prepararFotoColor(f);
        if (!listo) return;
        if (c.vista.startsWith("blob:")) URL.revokeObjectURL(c.vista);
        // Si el cuadrito es una muestra de tela del sitio (/img/), se mantiene: solo cambia la foto grande.
        if (!c.archivoMini && c.mini?.startsWith("/img/")) {
          URL.revokeObjectURL(listo.vista);
          c.archivoFoto = listo.archivoFoto;
          c.vista = c.mini;
        } else Object.assign(c, listo);
        pintarColores();
      });
      cambiar.append(archivo);
      // Solo el cuadrito de color (v0.44.1): por ejemplo, una foto de la tela.
      const cambiarMini = crear("label", "pa-boton pa-boton--suave pa-boton--chico pa-archivo", "Cambiar cuadrito");
      cambiarMini.title = `Cambiar solo el cuadrito de ${c.nombre || "este color"} (la foto grande no cambia)`;
      const archivoMini = crear("input");
      archivoMini.type = "file";
      archivoMini.accept = "image/jpeg,image/png,image/webp";
      archivoMini.setAttribute("data-color-mini", "");
      archivoMini.addEventListener("change", async () => {
        const f = archivoMini.files?.[0];
        archivoMini.value = "";
        if (!f) return;
        try {
          const mini = await reducirFoto(f, 320, 60 * 1024, "cuadrado");
          if (c.vista.startsWith("blob:") && !c.archivoFoto) URL.revokeObjectURL(c.vista);
          c.archivoMini = mini;
          c.vista = URL.createObjectURL(mini);
          pintarColores();
        } catch {
          $("[data-error-colores]").textContent = `No pudimos usar «${f.name}». Usa fotos JPG, PNG o WebP.`;
        }
      });
      cambiarMini.append(archivoMini);
      botones.append(
        boton("↑", `Subir ${c.nombre}`, () => mover(i, i - 1), i === 0),
        boton("↓", `Bajar ${c.nombre}`, () => mover(i, i + 1), i === total - 1),
        cambiar,
        cambiarMini,
        boton("Quitar", `Quitar ${c.nombre}`, () => {
          if (c.id && !confirm(`¿Quitar el color «${c.nombre}»? Deja de verse en la tienda al guardar.`)) return;
          const [q] = coloresEditor.splice(i, 1);
          if (q.vista.startsWith("blob:")) URL.revokeObjectURL(q.vista);
          pintarColores();
        })
      );
      li.append(img, nombre, disp, botones);
      if (c.vendidos) li.append(crear("p", "pa-tenue pa-chico pa-variante__vendidos", `Vendidos desde el último ajuste: ${c.vendidos}`));
      else if (!c.id) li.append(crear("p", "pa-variante__nuevo pa-variante__vendidos", "Nuevo: se sube al guardar"));
      else if (c.archivoFoto || c.archivoMini) li.append(crear("p", "pa-variante__nuevo pa-variante__vendidos", c.archivoFoto && c.archivoMini ? "Foto y cuadrito nuevos: se suben al guardar" : c.archivoFoto ? "Foto nueva: se sube al guardar" : "Cuadrito nuevo: se sube al guardar"));
      return li;
    })
  );
  $("[data-colores-cuenta]").textContent = `(${total} de ${maximoColores})`;
  $("[data-colores-maximo]").textContent = String(maximoColores);
  $("[data-colores-agregar]").hidden = total >= maximoColores;
  $("[data-colores-enfoque-caja]").hidden = total === 0;
  pintarEnfoque();
  pintarTotalColores();
  pintarOpciones();
}

/** Con colores, las unidades van por color: el "Disponible" del producto muestra la suma. */
function pintarTotalColores() {
  const campo = formProducto().elements.namedItem("disponible") as HTMLInputElement;
  if (opcionesEditor.length) {
    campo.disabled = true;
    campo.value = "";
    campo.placeholder = "Por opción (abajo)";
    $("[data-editor-vendidos]").textContent = "Con opciones, las unidades se escriben en cada opción (abajo).";
    return;
  }
  const con = coloresEditor.length > 0;
  campo.disabled = con;
  if (con) campo.value = totalColores();
  campo.placeholder = con ? "Suma de los colores" : "Sin límite";
  if (con) $("[data-editor-vendidos]").textContent = "Con colores, las unidades se escriben en cada color (abajo).";
}

// ─── opciones del producto (v0.40): tamaños u otras, con precio y unidades por combinación ───

interface OpcionEditor {
  id?: string;
  nombre: string;
  precio: string;
  disponible: string;
  /** Por id de color: unidades ("" = sin límite) o "no" (no viene). */
  colores: Record<string, string>;
  abierto: boolean;
  /** (v0.57) Foto de la opción ("" = sin foto) y la nueva por subir. */
  foto: string;
  archivoFoto?: File;
  vistaFoto?: string;
  /** (v0.57) Foto de cada color en esta opción, y las nuevas por subir. */
  fotosColores: Record<string, string>;
  archivos: Record<string, File>;
  vistas: Record<string, string>;
}

/** Foto grande para una opción (misma medida que la foto de un color). */
async function prepararFotoOpcion(f: File): Promise<{ archivo: File; vista: string } | null> {
  try {
    const archivo = await reducirFoto(f, 1200, 400 * 1024, "libre");
    return { archivo, vista: URL.createObjectURL(archivo) };
  } catch {
    $("[data-error-opciones]").textContent = `No pudimos usar «${f.name}». Usa fotos JPG, PNG o WebP.`;
    return null;
  }
}
let opcionesEditor: OpcionEditor[] = [];
let opcionesOriginal = "";
const coloresGuardados = () => coloresEditor.filter((c) => c.id) as (ColorEditor & { id: string })[];

function firmaOpciones(): string {
  return JSON.stringify({
    t: $<HTMLInputElement>("[data-opciones-titulo]").value.trim(),
    o: opcionesEditor.map((o) => [
      o.id ?? "",
      o.nombre.trim(),
      o.precio.trim(),
      o.disponible.trim(),
      coloresGuardados().map((c) => o.colores[c.id] ?? ""),
      o.archivoFoto ? "nueva" : o.foto,
      coloresGuardados().map((c) => (o.archivos[c.id] ? "nueva" : o.fotosColores[c.id] ?? "")),
    ]),
  });
}

function abrirOpciones(p: Producto | null) {
  $("[data-error-opciones]").textContent = "";
  $<HTMLInputElement>("[data-opciones-titulo]").value = p?.tituloOpciones ?? "";
  opcionesEditor = (p?.opciones ?? []).map((o) => ({
    id: o.id,
    nombre: o.nombre,
    precio: o.precio === null ? "" : String(o.precio),
    disponible: o.disponible === null ? "" : String(o.disponible),
    colores: Object.fromEntries(Object.entries(o.colores).map(([c, v]) => [c, v === "no" ? "no" : v.disponible === null ? "" : String(v.disponible)])),
    abierto: false,
    foto: o.foto ?? "",
    fotosColores: { ...(o.fotosColores ?? {}) },
    archivos: {},
    vistas: {},
  }));
  pintarOpciones();
  pintarColores();
  opcionesOriginal = firmaOpciones();
}

function pintarOpciones() {
  const lista = $("[data-opciones-lista]");
  const colores = coloresGuardados();
  const conColores = coloresEditor.length > 0;
  lista.replaceChildren(
    ...opcionesEditor.map((o, i) => {
      const li = crear("li", "pa-opprod__fila");
      const cabeza = crear("div", "pa-opprod__cabeza");
      const campo = (etiqueta: string, valor: string, poner: (v: string) => void, extra: Partial<HTMLInputElement> = {}) => {
        const l = crear("label", "", etiqueta);
        const inp = crear("input");
        inp.value = valor;
        Object.assign(inp, extra);
        inp.addEventListener("input", () => poner(inp.value));
        l.append(inp);
        return l;
      };
      cabeza.append(campo("Nombre", o.nombre, (v) => (o.nombre = v), { maxLength: 40, placeholder: "Ej: Mediano" }));
      cabeza.append(campo("Precio (opcional)", o.precio, (v) => (o.precio = v), { inputMode: "numeric", placeholder: "El del producto" }));
      if (!conColores) cabeza.append(campo("Unidades", o.disponible, (v) => (o.disponible = v), { inputMode: "numeric", placeholder: "Sin límite" }));
      const boton = (texto: string, etiqueta: string, accion: () => void, apagado = false) => {
        const b = crear("button", "pa-boton pa-boton--suave pa-boton--chico", texto);
        b.type = "button";
        b.setAttribute("aria-label", etiqueta);
        b.disabled = apagado;
        b.addEventListener("click", accion);
        return b;
      };
      const mover = (d: number) => () => {
        const [x] = opcionesEditor.splice(i, 1);
        opcionesEditor.splice(i + d, 0, x);
        pintarOpciones();
      };
      // Foto de la opción (v0.57): se ve al tocar esta opción en la tienda.
      const fotoActual = o.vistaFoto || o.foto;
      if (fotoActual) {
        const mini = crear("img", "pa-opprod__foto");
        mini.src = fotoActual;
        mini.alt = `Foto de ${o.nombre || "esta opción"}`;
        cabeza.append(mini);
      }
      const subir = crear("label", "pa-boton pa-boton--suave pa-boton--chico pa-archivo", fotoActual ? "Cambiar foto" : "Foto");
      subir.title = `Foto que se muestra al elegir ${o.nombre || "esta opción"}`;
      const archivoOp = crear("input");
      archivoOp.type = "file";
      archivoOp.accept = "image/jpeg,image/png,image/webp";
      archivoOp.setAttribute("data-opcion-foto", "");
      archivoOp.addEventListener("change", async () => {
        const f = archivoOp.files?.[0];
        archivoOp.value = "";
        if (!f) return;
        const listo = await prepararFotoOpcion(f);
        if (!listo) return;
        if (o.vistaFoto) URL.revokeObjectURL(o.vistaFoto);
        o.archivoFoto = listo.archivo;
        o.vistaFoto = listo.vista;
        pintarOpciones();
      });
      subir.append(archivoOp);
      cabeza.append(subir);
      if (fotoActual) {
        cabeza.append(boton("Quitar foto", `Quitar la foto de ${o.nombre}`, () => {
          if (o.vistaFoto) URL.revokeObjectURL(o.vistaFoto);
          delete o.archivoFoto;
          delete o.vistaFoto;
          o.foto = "";
          pintarOpciones();
        }));
      }
      if (conColores) {
        const vienen = colores.filter((c) => (o.colores[c.id] ?? "") !== "no").length;
        cabeza.append(boton(`${o.abierto ? "▴" : "▾"} Unidades y fotos por color (${vienen} de ${colores.length})`, `Unidades y fotos por color de ${o.nombre}`, () => {
          o.abierto = !o.abierto;
          pintarOpciones();
        }));
      }
      cabeza.append(
        boton("↑", `Subir ${o.nombre}`, mover(-1), i === 0),
        boton("↓", `Bajar ${o.nombre}`, mover(1), i === opcionesEditor.length - 1),
        boton("Quitar", `Quitar ${o.nombre}`, () => {
          if (o.id && !confirm(`¿Quitar la opción «${o.nombre}»? Deja de verse en la tienda al guardar.`)) return;
          opcionesEditor.splice(i, 1);
          pintarOpciones();
          pintarColores();
        })
      );
      li.append(cabeza);
      if (conColores && o.abierto) {
        const grilla = crear("div", "pa-opprod__colores");
        for (const c of colores) {
          const valor = o.colores[c.id] ?? "";
          const no = valor === "no";
          const fila = crear("div", `pa-opprod__color${no ? " pa-opprod__color--no" : ""}`);
          const viene = crear("input");
          viene.type = "checkbox";
          viene.checked = !no;
          viene.setAttribute("aria-label", `${c.nombre} viene en ${o.nombre}`);
          const img = crear("img");
          img.src = c.vista;
          img.alt = "";
          const u = crear("input");
          u.type = "text";
          u.inputMode = "numeric";
          u.placeholder = "Sin límite";
          u.value = no ? "" : valor;
          u.disabled = no;
          u.setAttribute("aria-label", `Unidades de ${o.nombre} en ${c.nombre}`);
          u.addEventListener("input", () => (o.colores[c.id] = u.value));
          viene.addEventListener("change", () => {
            o.colores[c.id] = viene.checked ? "" : "no";
            pintarOpciones();
          });
          fila.append(viene, img, crear("span", "", c.nombre), u);
          // Foto de este color en esta opción (v0.57): p. ej. la scrunchie roja en la talla S.
          if (!no) {
            const vista = o.vistas[c.id] || o.fotosColores[c.id];
            const fotoFila = crear("div", "pa-opprod__fotocolor");
            if (vista) {
              const f = crear("img");
              f.src = vista;
              f.alt = `${c.nombre} en ${o.nombre}`;
              fotoFila.append(f);
            }
            const sube = crear("label", "pa-boton pa-boton--suave pa-boton--chico pa-archivo", vista ? "Cambiar" : "Foto");
            sube.title = `Foto de ${c.nombre} en ${o.nombre || "esta opción"}`;
            const arch = crear("input");
            arch.type = "file";
            arch.accept = "image/jpeg,image/png,image/webp";
            arch.setAttribute("aria-label", `Foto de ${c.nombre} en ${o.nombre}`);
            arch.addEventListener("change", async () => {
              const archivo = arch.files?.[0];
              arch.value = "";
              if (!archivo) return;
              const listo = await prepararFotoOpcion(archivo);
              if (!listo) return;
              if (o.vistas[c.id]) URL.revokeObjectURL(o.vistas[c.id]);
              o.archivos[c.id] = listo.archivo;
              o.vistas[c.id] = listo.vista;
              pintarOpciones();
            });
            sube.append(arch);
            fotoFila.append(sube);
            if (vista) {
              fotoFila.append(boton("×", `Quitar la foto de ${c.nombre} en ${o.nombre}`, () => {
                if (o.vistas[c.id]) URL.revokeObjectURL(o.vistas[c.id]);
                delete o.vistas[c.id];
                delete o.archivos[c.id];
                delete o.fotosColores[c.id];
                pintarOpciones();
              }));
            }
            fila.append(fotoFila);
          }
          grilla.append(fila);
        }
        const todos = crear("div", "pa-opprod__cabeza");
        todos.append(
          boton("Viene en todos", `Marcar todos los colores en ${o.nombre}`, () => {
            for (const c of colores) if (o.colores[c.id] === "no") o.colores[c.id] = "";
            pintarOpciones();
          }),
          boton("Ninguno", `Desmarcar todos los colores en ${o.nombre}`, () => {
            for (const c of colores) o.colores[c.id] = "no";
            pintarOpciones();
          })
        );
        li.append(todos, grilla);
      }
      return li;
    })
  );
  $("[data-opciones-cuenta]").textContent = opcionesEditor.length ? `(${opcionesEditor.length})` : "";
  $<HTMLButtonElement>("[data-opciones-agregar]").disabled = opcionesEditor.length >= 12;
  $("[data-opciones-nota]").hidden = coloresEditor.every((c) => c.id);
}

$("[data-opciones-agregar]").addEventListener("click", () => {
  opcionesEditor.push({ nombre: "", precio: "", disponible: "", colores: {}, abierto: false, foto: "", fotosColores: {}, archivos: {}, vistas: {} });
  pintarOpciones();
  pintarColores();
  $$<HTMLElement>("[data-opciones-lista] .pa-opprod__fila").at(-1)?.querySelector("input")?.focus();
});

async function prepararFotoColor(f: File): Promise<Pick<ColorEditor, "archivoFoto" | "archivoMini" | "vista"> | null> {
  try {
    // Grande sin recortar (para la ficha y la lupa) y miniatura cuadrada liviana.
    const foto = await reducirFoto(f, 1200, 400 * 1024, "libre");
    const mini = await reducirFoto(f, 320, 60 * 1024, "cuadrado");
    return { archivoFoto: foto, archivoMini: mini, vista: URL.createObjectURL(mini) };
  } catch {
    $("[data-error-colores]").textContent = `No pudimos usar «${f.name}». Usa fotos JPG, PNG o WebP.`;
    return null;
  }
}

function pintarEnfoque() {
  const primero = coloresEditor[0];
  const img = $<HTMLImageElement>("[data-enfoque-img]");
  const muestra = $<HTMLImageElement>("[data-enfoque-muestra]");
  if (!primero) return;
  img.src = primero.vista;
  muestra.src = primero.vista;
  muestra.style.transformOrigin = `${enfoqueColores.x}% ${enfoqueColores.y}%`;
  const punto = $("[data-enfoque-punto]");
  punto.style.left = `${enfoqueColores.x}%`;
  punto.style.top = `${enfoqueColores.y}%`;
}

$("[data-enfoque-foto]").addEventListener("click", (e) => {
  const caja = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const ev = e as MouseEvent;
  enfoqueColores = {
    x: Math.round(Math.min(100, Math.max(0, ((ev.clientX - caja.left) / caja.width) * 100))),
    y: Math.round(Math.min(100, Math.max(0, ((ev.clientY - caja.top) / caja.height) * 100))),
  };
  pintarEnfoque();
});

function abrirColores(p: Producto | null) {
  soltarVistasColores();
  $("[data-error-colores]").textContent = "";
  $<HTMLSelectElement>("[data-colores-titulo]").value = p?.tituloColores ?? "Color";
  enfoqueColores = p?.enfoqueColores ? { ...p.enfoqueColores } : { x: 50, y: 50 };
  coloresEditor = (p?.colores ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombre,
    disponible: c.disponible === null ? "" : String(c.disponible),
    vendidos: c.vendidos,
    foto: c.foto,
    mini: c.mini,
    vista: c.mini ?? c.foto ?? "",
  }));
  pintarColores();
  coloresOriginal = firmaColores();
  const n = p?.fotosSitio ?? 0;
  $("[data-colores-sitio]").hidden = n === 0;
  $("[data-colores-sitio-texto]").textContent = fraseFotos(n);
  if (!coloresEditor.length) {
    const campo = formProducto().elements.namedItem("disponible") as HTMLInputElement;
    campo.disabled = false;
  }
}

$<HTMLInputElement>("[data-colores-archivo]").addEventListener("change", async (e) => {
  const input = e.currentTarget as HTMLInputElement;
  const archivos = [...(input.files ?? [])];
  input.value = "";
  const error = $("[data-error-colores]");
  error.textContent = "";
  const libres = maximoColores - coloresEditor.length;
  if (archivos.length > libres) error.textContent = `Solo caben ${libres} colores más (máximo ${maximoColores}). Se agregaron los primeros.`;
  for (const [n, f] of archivos.slice(0, libres).entries()) {
    $("[data-colores-cuenta]").textContent = `(preparando ${n + 1} de ${Math.min(archivos.length, libres)}…)`;
    const listo = await prepararFotoColor(f);
    if (listo) coloresEditor.push({ nombre: nombreDeArchivo(f.name, coloresEditor.length + 1), disponible: "", vendidos: null, ...listo });
  }
  pintarColores();
});

// ─── cómo se ve la ficha (ajustes de toda la tienda) ───

function pintarAjustesFicha(a: AjustesFicha) {
  const f = $<HTMLFormElement>('[data-form="ficha-ajustes"]');
  for (const r of $$<HTMLInputElement>('input[name="miniatura"]', f)) r.checked = r.value === a.miniatura;
  for (const k of ["categoria", "disponible", "cuentaColores", "lupa", "confianza"] as const) {
    (f.elements.namedItem(k) as HTMLInputElement).checked = a[k];
  }
}

$<HTMLFormElement>('[data-form="ficha-ajustes"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  errorDe(f);
  const casilla = (n: string) => (f.elements.namedItem(n) as HTMLInputElement).checked;
  const ajustes = {
    miniatura: f.querySelector<HTMLInputElement>('input[name="miniatura"]:checked')?.value ?? "completa",
    categoria: casilla("categoria"),
    disponible: casilla("disponible"),
    cuentaColores: casilla("cuentaColores"),
    lupa: casilla("lupa"),
    confianza: casilla("confianza"),
  };
  await conBoton(f, async () => {
    const r = await enviar<{ ajustesFicha: AjustesFicha }>(`${API}/productos`, { accion: "ajustes-ficha", ajustes });
    if (siSeCerro(r.status)) return;
    if (!r.ok) return errorDe(f, r.datos.message || "No se pudo guardar.");
    pintarAjustesFicha(r.datos.ajustesFicha);
    avisar("Guardado. Las fichas se actualizan en unos segundos.");
  });
});

// ─── cómo se ven en la tienda los productos con colores (v0.37) ───

interface VistaListasPanel {
  categorias: "producto" | "color";
  general: "producto" | "color";
}

function pintarVistaListas(v: VistaListasPanel) {
  const f = $<HTMLFormElement>('[data-form="vista-listas"]');
  for (const k of ["categorias", "general"] as const) {
    for (const r of $$<HTMLInputElement>(`input[name="${k}"]`, f)) r.checked = r.value === v[k];
  }
}

$<HTMLFormElement>('[data-form="vista-listas"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  errorDe(f);
  const elegido = (n: string) => f.querySelector<HTMLInputElement>(`input[name="${n}"]:checked`)?.value ?? "producto";
  const vista = { categorias: elegido("categorias"), general: elegido("general") };
  await conBoton(f, async () => {
    const r = await enviar<{ vistaListas: VistaListasPanel }>(`${API}/productos`, { accion: "vista-listas", vista });
    if (siSeCerro(r.status)) return;
    if (!r.ok) return errorDe(f, r.datos.message || "No se pudo guardar.");
    pintarVistaListas(r.datos.vistaListas);
    avisar("Guardado. La tienda se actualiza en menos de un minuto.");
  });
});

// ─────────────────────────── diseño y textos ───────────────────────────

const vistaSitio = crearVistaSitio({ raiz, avisar, siSeCerro, conBoton });

// ─────────────────────────── categorías ───────────────────────────

interface CategoriaPanel {
  id: string;
  nombre: string;
  corto: string;
  bajada: string;
  /** Texto de la página de la categoría (v0.44). */
  descripcion?: string;
  imagen: string;
  productos: number;
  editada: boolean;
  nueva?: boolean;
  original: { nombre: string; corto: string; bajada: string; descripcion?: string };
  subcategorias?: { id: string; nombre: string; productos: number }[];
}
let listaCategoriasPanel: CategoriaPanel[] = [];
let maximoSubcategorias = 12;

async function cargarCategorias() {
  const r = await obtener<{ categorias: CategoriaPanel[]; editadas: boolean; nuevas?: number; maximoNuevas?: number; maximoSubcategorias?: number }>(`${API}/categorias`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudieron cargar las categorías.");
  listaCategoriasPanel = r.datos.categorias;
  if (r.datos.maximoSubcategorias) maximoSubcategorias = r.datos.maximoSubcategorias;
  $("[data-restablecer-categorias]").hidden = !r.datos.editadas;
  const usadas = r.datos.nuevas ?? 0;
  const tope = r.datos.maximoNuevas ?? 0;
  const lleno = tope > 0 && usadas >= tope;
  $<HTMLButtonElement>("[data-nueva-categoria]").disabled = lleno;
  $("[data-cupo-categorias]").textContent = lleno
    ? `Llegaste al máximo de ${tope} categorías nuevas. Para crear otra, borra una que no uses.`
    : usadas > 0
      ? `Categorías nuevas: ${usadas} de ${tope}.`
      : "";
  $("[data-lista-categorias]").replaceChildren(
    ...listaCategoriasPanel.map((c) => {
      const li = crear("li", "pa-fila");
      const img = crear("img");
      if (c.imagen) img.src = c.imagen;
      img.alt = "";
      img.width = 64;
      img.height = 64;
      img.loading = "lazy";
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", c.nombre));
      const datos = crear("div", "pa-fila__datos");
      datos.append(crear("span", "", c.productos === 1 ? "1 producto" : `${c.productos} productos`));
      if (c.corto && c.corto !== c.nombre) datos.append(crear("span", "", `Corto: ${c.corto}`));
      if (c.bajada) datos.append(crear("span", "", `Bajada: ${c.bajada}`));
      if (c.descripcion) datos.append(crear("span", "", "Con texto"));
      if (c.subcategorias?.length) datos.append(crear("span", "", `Subcategorías: ${c.subcategorias.map((x) => x.nombre).join(" · ")}`));
      if (c.nueva) datos.append(crear("span", "pa-etiqueta pa-etiqueta--ok", "Nueva"));
      else if (c.editada) datos.append(crear("span", "pa-etiqueta pa-etiqueta--acento", "Editada"));
      info.append(datos);
      const botones = crear("div", "pa-fila__botones");
      const editar = crear("button", "pa-boton pa-boton--chico", "Editar");
      editar.type = "button";
      editar.setAttribute("aria-label", `Editar la categoría ${c.nombre}`);
      editar.dataset.guia = "editar-categoria";
      editar.addEventListener("click", () => abrirEditorCategoria(c));
      const ver = crear("a", "pa-boton pa-boton--suave pa-boton--chico", "Ver");
      ver.href = `/tienda/${encodeURIComponent(c.id)}/`;
      ver.target = "_blank";
      ver.rel = "noopener";
      const borrar = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Borrar");
      borrar.type = "button";
      borrar.setAttribute("aria-label", `Borrar la categoría ${c.nombre}`);
      if (c.productos > 0) borrar.title = "Primero mueve sus productos a otra categoría.";
      borrar.addEventListener("click", () => borrarCategoria(c, borrar));
      botones.append(editar, ver, borrar);
      li.append(img, info, botones);
      return li;
    })
  );
}

async function borrarCategoria(c: CategoriaPanel, boton: HTMLButtonElement) {
  if (c.productos > 0) {
    return avisar(`“${c.nombre}” tiene ${c.productos === 1 ? "1 producto" : `${c.productos} productos`}. Muévelos a otra categoría (en Productos → Editar) y vuelve a intentar.`);
  }
  if (!confirm(`¿Borrar la categoría “${c.nombre}”? Desaparece del menú, del inicio y de la tienda.`)) return;
  boton.disabled = true;
  const r = await enviar(`${API}/categorias`, { accion: "borrar", id: c.id });
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    boton.disabled = false;
    return avisar(r.datos.message || "No se pudo borrar.");
  }
  avisar("Categoría borrada. La tienda se actualiza en unos segundos.");
  await cargarCategorias();
}

$("[data-nueva-categoria]").addEventListener("click", () => abrirEditorCategoria(null));

$("[data-restablecer-categorias]").addEventListener("click", async () => {
  if (!confirm("¿Volver a los nombres y fotos originales de todas las categorías?")) return;
  const r = await enviar(`${API}/categorias`, { accion: "restablecer" });
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo restablecer.");
  avisar("Listo, volvieron los nombres y fotos originales.");
  await cargarCategorias();
});

const editorCategoria = () => $("[data-editor-categoria]") as HTMLDialogElement;
const formCategoria = () => $<HTMLFormElement>('[data-form="categoria"]');
let categoriaEditando: CategoriaPanel | null = null;
let subcatsEditor: { id?: string; nombre: string; productos: number }[] = [];

function pintarSubcatsEditor() {
  const lista = $("[data-subcats-lista]");
  lista.replaceChildren(
    ...subcatsEditor.map((x, i) => {
      const li = crear("li");
      const input = crear("input");
      input.value = x.nombre;
      input.maxLength = 40;
      input.placeholder = "Ej: Microfibra";
      input.setAttribute("aria-label", `Nombre de la subcategoría ${i + 1}`);
      input.addEventListener("input", () => (x.nombre = input.value));
      const boton = (texto: string, etiqueta: string, accion: () => void, apagado = false) => {
        const b = crear("button", "pa-boton pa-boton--suave pa-boton--chico", texto);
        b.type = "button";
        b.setAttribute("aria-label", etiqueta);
        b.disabled = apagado;
        b.addEventListener("click", accion);
        return b;
      };
      const mover = (d: number) => () => {
        const [y] = subcatsEditor.splice(i, 1);
        subcatsEditor.splice(i + d, 0, y);
        pintarSubcatsEditor();
      };
      li.append(
        input,
        boton("↑", "Subir", mover(-1), i === 0),
        boton("↓", "Bajar", mover(1), i === subcatsEditor.length - 1),
        boton("Quitar", `Quitar ${x.nombre || "esta subcategoría"}`, () => {
          if (x.productos > 0 && !confirm(`«${x.nombre}» tiene ${x.productos === 1 ? "1 producto" : `${x.productos} productos`}. Si la quitas, esos productos quedan sin subcategoría (se siguen viendo en «Todos»). ¿Quitarla?`)) return;
          subcatsEditor.splice(i, 1);
          pintarSubcatsEditor();
        })
      );
      if (x.productos > 0) li.append(crear("small", "", x.productos === 1 ? "1 producto" : `${x.productos} productos`));
      return li;
    })
  );
  $("[data-subcats-maximo]").textContent = String(maximoSubcategorias);
  $<HTMLButtonElement>("[data-subcats-agregar]").disabled = subcatsEditor.length >= maximoSubcategorias;
}
$("[data-subcats-agregar]").addEventListener("click", () => {
  subcatsEditor.push({ nombre: "", productos: 0 });
  pintarSubcatsEditor();
  $$<HTMLInputElement>("[data-subcats-lista] input").at(-1)?.focus();
});
let fotoPendienteCategoria: File | null = null;
let vistaPreviaCategoria = "";

/** c = null: crear una categoría nueva. */
function abrirEditorCategoria(c: CategoriaPanel | null) {
  categoriaEditando = c;
  fotoPendienteCategoria = null;
  const f = formCategoria();
  f.reset();
  errorDe(f);
  $$("[data-error-categoria]", f).forEach((e) => (e.textContent = ""));
  $$("[aria-invalid]", f).forEach((e) => e.removeAttribute("aria-invalid"));
  $("[data-error-foto-categoria]").textContent = "";
  $("[data-categoria-titulo]").textContent = c ? `Categoría: ${c.nombre}` : "Nueva categoría";
  (f.elements.namedItem("nombre") as HTMLInputElement).value = c?.nombre ?? "";
  (f.elements.namedItem("corto") as HTMLInputElement).value = !c || c.corto === c.nombre ? "" : c.corto;
  (f.elements.namedItem("bajada") as HTMLInputElement).value = c?.bajada ?? "";
  (f.elements.namedItem("descripcion") as HTMLTextAreaElement).value = c?.descripcion ?? "";
  $("[data-categoria-original]").textContent = c?.editada && !c.nueva ? `Nombre original del sitio: ${c.original.nombre}` : "";
  subcatsEditor = (c?.subcategorias ?? []).map((x) => ({ ...x }));
  pintarSubcatsEditor();
  if (vistaPreviaCategoria) URL.revokeObjectURL(vistaPreviaCategoria);
  vistaPreviaCategoria = "";
  const img = $<HTMLImageElement>("[data-categoria-foto]");
  if (c?.imagen) img.src = c.imagen;
  else img.removeAttribute("src");
  img.alt = c ? `Foto de ${c.nombre}` : "Foto de la categoría nueva";
  editorCategoria().showModal();
  (f.elements.namedItem("nombre") as HTMLInputElement).focus();
}
$("[data-cerrar-categoria]").addEventListener("click", () => editorCategoria().close());

$<HTMLInputElement>("[data-categoria-archivo]").addEventListener("change", async (e) => {
  const input = e.currentTarget as HTMLInputElement;
  const archivo = input.files?.[0];
  input.value = "";
  const error = $("[data-error-foto-categoria]");
  error.textContent = "";
  if (!archivo) return;
  try {
    error.textContent = "Preparando la foto…";
    fotoPendienteCategoria = await reducirFoto(archivo, 800);
    error.textContent = "";
    if (vistaPreviaCategoria) URL.revokeObjectURL(vistaPreviaCategoria);
    vistaPreviaCategoria = URL.createObjectURL(fotoPendienteCategoria);
    $<HTMLImageElement>("[data-categoria-foto]").src = vistaPreviaCategoria;
  } catch (err) {
    fotoPendienteCategoria = null;
    error.textContent = err instanceof Error ? err.message : "No pudimos usar esa foto.";
  }
});

formCategoria().addEventListener("submit", async (e) => {
  e.preventDefault();
  const c = categoriaEditando;
  const f = e.currentTarget as HTMLFormElement;
  const d = new FormData(f);
  errorDe(f);
  $$("[data-error-categoria]", f).forEach((x) => (x.textContent = ""));
  $$("[aria-invalid]", f).forEach((x) => x.removeAttribute("aria-invalid"));
  await conBoton(f, async () => {
    const categoria = {
      nombre: String(d.get("nombre") || ""),
      corto: String(d.get("corto") || ""),
      bajada: String(d.get("bajada") || ""),
      descripcion: String(d.get("descripcion") || ""),
      // Las filas vacías se ignoran; las que tienen nombre se guardan en este orden.
      subcategorias: subcatsEditor.filter((x) => x.nombre.trim()).map((x) => ({ ...(x.id ? { id: x.id } : {}), nombre: x.nombre.trim() })),
    };
    const r = await enviar<{ errores?: Record<string, string>; id?: string }>(
      `${API}/categorias`,
      c ? { accion: "guardar", id: c.id, categoria } : { accion: "crear", categoria }
    );
    if (siSeCerro(r.status)) return;
    if (!r.ok) {
      for (const [campo, texto] of Object.entries(r.datos.errores ?? {})) {
        const lugar = f.querySelector<HTMLElement>(`[data-error-categoria="${campo}"]`);
        if (lugar) lugar.textContent = texto;
        f.querySelector(`[name="${campo}"]`)?.setAttribute("aria-invalid", "true");
      }
      return errorDe(f, r.datos.message || "No se pudo guardar.");
    }
    const id = c?.id ?? r.datos.id ?? "";
    if (!c) categoriaEditando = { id, nombre: categoria.nombre, corto: categoria.corto, bajada: categoria.bajada, imagen: "", productos: 0, editada: false, nueva: true, original: { ...categoria } };
    if (fotoPendienteCategoria && id) {
      const subida = await subirFotoCategoria(id, fotoPendienteCategoria);
      if (siSeCerro(subida.status)) return;
      if (!subida.ok) {
        await cargarCategorias();
        $("[data-error-foto-categoria]").textContent = subida.datos.message || "El nombre se guardó, pero la foto no.";
        return;
      }
      fotoPendienteCategoria = null;
    }
    editorCategoria().close();
    avisar(c ? "Guardado. La tienda se actualiza en unos segundos." : "Categoría creada. Ya puedes asignarle productos en Productos → Editar.");
    await cargarCategorias();
  });
});

// ─────────────────────────── portada (carrusel) ───────────────────────────

interface Diapo {
  id?: string;
  imagen: string;
  imagenAlt: string;
  imagenMovil?: string;
  enfoque?: "izquierda" | "centro" | "derecha";
  antetitulo?: string;
  titulo?: string;
  subtitulo?: string;
  texto?: string;
  boton?: { texto: string; enlace: string };
}
interface EstadoPortada {
  diapositivas: Diapo[];
  segundos: number;
  automatico: boolean;
  controles?: string;
}

let portada: EstadoPortada | null = null;
let maximoDiapos = 8;
const SEGUNDOS = [4, 5, 6, 7, 8, 10, 12, 15];

async function cargarPortada() {
  const r = await obtener<{ carrusel: EstadoPortada; editado: boolean; limites: { diapositivas: number } }>(`${API}/carrusel`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo cargar la portada.");
  portada = r.datos.carrusel;
  maximoDiapos = r.datos.limites?.diapositivas ?? 8;
  pintarPortada(r.datos.editado);
}

function pintarPortada(editado: boolean) {
  if (!portada) return;
  const p = portada;
  $<HTMLInputElement>("[data-carrusel-automatico]").checked = p.automatico;
  const sel = $<HTMLSelectElement>("[data-carrusel-segundos]");
  const opciones = [...new Set([...SEGUNDOS, p.segundos])].sort((a, b) => a - b);
  sel.replaceChildren(...opciones.map((n) => new Option(`${n} segundos`, String(n))));
  sel.value = String(p.segundos);
  sel.disabled = !p.automatico;
  $<HTMLSelectElement>("[data-carrusel-controles]").value = p.controles ?? "burbuja";
  const total = p.diapositivas.length;
  $<HTMLButtonElement>("[data-nueva-diapo]").disabled = total >= maximoDiapos;
  $("[data-portada-estado]").textContent =
    (total >= maximoDiapos ? `Llegaste al máximo de ${maximoDiapos} diapositivas. ` : "") +
    (editado ? "Esta portada se editó desde el panel." : "Esta es la portada original del sitio.");
  $("[data-restablecer-portada]").hidden = !editado;

  $("[data-lista-diapos]").replaceChildren(
    ...p.diapositivas.map((d, i) => {
      const li = crear("li", "pa-fila pa-fila--diapo");
      const img = crear("img");
      img.src = d.imagen;
      img.alt = "";
      img.width = 112;
      img.height = 70;
      img.loading = "lazy";
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", [d.titulo, d.subtitulo].filter(Boolean).join(" · ").replace(/\*/g, "") || "Sin título"));
      const datos = crear("div", "pa-fila__datos");
      datos.append(crear("span", "pa-etiqueta", `${i + 1} de ${total}`));
      if (d.boton) datos.append(crear("span", "", `Botón "${d.boton.texto}" → ${d.boton.enlace}`));
      else datos.append(crear("span", "", "Sin botón"));
      info.append(datos);
      const botones = crear("div", "pa-fila__botones");
      const boton = (texto: string, etiqueta: string, accion: () => void, deshabilitado = false, clase = "pa-boton pa-boton--suave pa-boton--chico") => {
        const b = crear("button", clase, texto);
        b.type = "button";
        b.setAttribute("aria-label", etiqueta);
        b.disabled = deshabilitado;
        b.addEventListener("click", accion);
        botones.append(b);
      };
      boton("↑", `Subir la diapositiva ${i + 1}`, () => moverDiapo(i, -1), i === 0, "pa-boton pa-boton--suave pa-boton--chico pa-boton--icono");
      boton("↓", `Bajar la diapositiva ${i + 1}`, () => moverDiapo(i, 1), i === total - 1, "pa-boton pa-boton--suave pa-boton--chico pa-boton--icono");
      boton("Editar", `Editar la diapositiva ${i + 1}`, () => abrirEditorDiapo(i), false, "pa-boton pa-boton--chico");
      boton("Eliminar", `Eliminar la diapositiva ${i + 1}`, () => eliminarDiapo(i), total <= 1);
      li.append(img, info, botones);
      return li;
    })
  );
}

/** Guarda la portada completa. Devuelve los errores por campo si los hay. */
async function guardarPortada(nueva: EstadoPortada, listo: string): Promise<{ ok: boolean; errores?: Record<string, string>; message?: string }> {
  const r = await enviar<{ carrusel: EstadoPortada; errores?: Record<string, string> }>(`${API}/carrusel`, { accion: "guardar", carrusel: nueva });
  if (siSeCerro(r.status)) return { ok: false };
  if (!r.ok) return { ok: false, errores: r.datos.errores, message: r.datos.message || "No se pudo guardar." };
  portada = r.datos.carrusel;
  pintarPortada(true);
  avisar(listo);
  return { ok: true };
}

async function moverDiapo(i: number, paso: number) {
  if (!portada) return;
  const lista = [...portada.diapositivas];
  const j = i + paso;
  if (j < 0 || j >= lista.length) return;
  [lista[i], lista[j]] = [lista[j], lista[i]];
  const r = await guardarPortada({ ...portada, diapositivas: lista }, "Orden guardado.");
  if (!r.ok && r.message) avisar(r.message);
}

async function eliminarDiapo(i: number) {
  if (!portada || portada.diapositivas.length <= 1) return;
  if (!confirm(`¿Eliminar la diapositiva ${i + 1}? Dejará de verse en la portada.`)) return;
  const r = await guardarPortada({ ...portada, diapositivas: portada.diapositivas.filter((_, k) => k !== i) }, "Diapositiva eliminada.");
  if (!r.ok && r.message) avisar(r.message);
}

async function guardarAjustesPortada() {
  if (!portada) return;
  const automatico = $<HTMLInputElement>("[data-carrusel-automatico]").checked;
  const segundos = Number($<HTMLSelectElement>("[data-carrusel-segundos]").value);
  const controles = $<HTMLSelectElement>("[data-carrusel-controles]").value;
  const r = await guardarPortada({ ...portada, automatico, segundos, controles }, "Listo, guardado.");
  if (!r.ok) {
    if (r.message) avisar(r.message);
    await cargarPortada();
  }
}
$("[data-carrusel-automatico]").addEventListener("change", guardarAjustesPortada);
$("[data-carrusel-segundos]").addEventListener("change", guardarAjustesPortada);
$("[data-carrusel-controles]").addEventListener("change", guardarAjustesPortada);

$("[data-restablecer-portada]").addEventListener("click", async () => {
  if (!confirm("¿Volver a la portada original del sitio? Se pierden las diapositivas editadas aquí.")) return;
  const r = await enviar(`${API}/carrusel`, { accion: "restablecer" });
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo restablecer.");
  avisar("Volvió la portada original.");
  await cargarPortada();
});

// ─── editor de diapositiva ───

const editorDiapo = () => $("[data-editor-diapo]") as HTMLDialogElement;
const formDiapo = () => $<HTMLFormElement>('[data-form="diapo"]');
let indiceDiapo: number | null = null; // null = nueva
let imagenDiapo = "";
let fotoPendienteDiapo: File | null = null;
let vistaPreviaDiapo = "";
// Foto para celular (opcional, v0.36).
let imagenMovilDiapo = "";
let fotoPendienteMovil: File | null = null;
let vistaPreviaMovil = "";

function pintarFotoMovil() {
  const img = $<HTMLImageElement>("[data-diapo-foto-movil]");
  const src = vistaPreviaMovil || imagenMovilDiapo;
  img.hidden = !src;
  if (src) img.src = src;
  else img.removeAttribute("src");
  img.alt = src ? "Foto para celular" : "";
  $("[data-quitar-foto-movil]").hidden = !src;
}

function limpiarErroresDiapo() {
  const f = formDiapo();
  errorDe(f);
  $$("[data-error-diapo]", f).forEach((e) => (e.textContent = ""));
  $$("[aria-invalid]", f).forEach((e) => e.removeAttribute("aria-invalid"));
  $("[data-error-foto-diapo]").textContent = "";
  $("[data-error-foto-movil]").textContent = "";
}

function abrirEditorDiapo(i: number | null) {
  if (!portada) return;
  const d: Diapo | null = i === null ? null : portada.diapositivas[i];
  indiceDiapo = i;
  imagenDiapo = d?.imagen ?? "";
  fotoPendienteDiapo = null;
  imagenMovilDiapo = d?.imagenMovil ?? "";
  fotoPendienteMovil = null;
  if (vistaPreviaMovil) URL.revokeObjectURL(vistaPreviaMovil);
  vistaPreviaMovil = "";
  const f = formDiapo();
  f.reset();
  limpiarErroresDiapo();
  $("[data-diapo-titulo]").textContent = d ? `Diapositiva ${(i ?? 0) + 1}` : "Nueva diapositiva";
  const campo = (n: string) => f.elements.namedItem(n) as HTMLInputElement;
  campo("imagenAlt").value = d?.imagenAlt ?? "";
  campo("antetitulo").value = d?.antetitulo ?? "";
  campo("titulo").value = d?.titulo ?? "";
  campo("subtitulo").value = d?.subtitulo ?? "";
  (f.elements.namedItem("texto") as HTMLTextAreaElement).value = d?.texto ?? "";
  campo("botonTexto").value = d?.boton?.texto ?? "";
  campo("enlace").value = d?.boton?.enlace ?? "";
  for (const r of $$<HTMLInputElement>('input[name="enfoque"]', f)) r.checked = r.value === (d?.enfoque ?? "centro");
  if (vistaPreviaDiapo) URL.revokeObjectURL(vistaPreviaDiapo);
  vistaPreviaDiapo = "";
  const img = $<HTMLImageElement>("[data-diapo-foto]");
  img.src = imagenDiapo;
  img.alt = d ? "Foto actual de la diapositiva" : "";
  pintarFotoMovil();
  editorDiapo().showModal();
  campo("titulo").focus();
}
$("[data-nueva-diapo]").addEventListener("click", () => abrirEditorDiapo(null));
$("[data-cerrar-diapo]").addEventListener("click", () => editorDiapo().close());

$<HTMLInputElement>("[data-diapo-archivo]").addEventListener("change", async (e) => {
  const input = e.currentTarget as HTMLInputElement;
  const archivo = input.files?.[0];
  input.value = "";
  const error = $("[data-error-foto-diapo]");
  error.textContent = "";
  if (!archivo) return;
  try {
    error.textContent = "Preparando la foto…";
    fotoPendienteDiapo = await reducirFoto(archivo, 1920, 900 * 1024, "libre");
    error.textContent = "";
    if (vistaPreviaDiapo) URL.revokeObjectURL(vistaPreviaDiapo);
    vistaPreviaDiapo = URL.createObjectURL(fotoPendienteDiapo);
    $<HTMLImageElement>("[data-diapo-foto]").src = vistaPreviaDiapo;
  } catch (err) {
    fotoPendienteDiapo = null;
    error.textContent = err instanceof Error ? err.message : "No pudimos usar esa foto.";
  }
});

$<HTMLInputElement>("[data-diapo-archivo-movil]").addEventListener("change", async (e) => {
  const input = e.currentTarget as HTMLInputElement;
  const archivo = input.files?.[0];
  input.value = "";
  const error = $("[data-error-foto-movil]");
  error.textContent = "";
  if (!archivo) return;
  try {
    error.textContent = "Preparando la foto…";
    fotoPendienteMovil = await reducirFoto(archivo, 1200, 900 * 1024, "libre");
    error.textContent = "";
    if (vistaPreviaMovil) URL.revokeObjectURL(vistaPreviaMovil);
    vistaPreviaMovil = URL.createObjectURL(fotoPendienteMovil);
    pintarFotoMovil();
  } catch (err) {
    fotoPendienteMovil = null;
    error.textContent = err instanceof Error ? err.message : "No pudimos usar esa foto.";
  }
});
$("[data-quitar-foto-movil]").addEventListener("click", () => {
  imagenMovilDiapo = "";
  fotoPendienteMovil = null;
  if (vistaPreviaMovil) URL.revokeObjectURL(vistaPreviaMovil);
  vistaPreviaMovil = "";
  pintarFotoMovil();
});

formDiapo().addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!portada) return;
  const f = e.currentTarget as HTMLFormElement;
  const datos = new FormData(f);
  limpiarErroresDiapo();
  if (!imagenDiapo && !fotoPendienteDiapo) {
    $("[data-error-foto-diapo]").textContent = "Elige una foto.";
    return;
  }
  const t = (n: string) => String(datos.get(n) || "").trim();
  await conBoton(f, async () => {
    if (fotoPendienteDiapo) {
      $("[data-error-foto-diapo]").textContent = "Subiendo la foto…";
      const subida = await subirFotoCarrusel(fotoPendienteDiapo);
      if (siSeCerro(subida.status)) return;
      if (!subida.ok) {
        $("[data-error-foto-diapo]").textContent = subida.datos.message || "No se pudo subir la foto.";
        return;
      }
      $("[data-error-foto-diapo]").textContent = "";
      // Ya subida: si falla el guardado, no se vuelve a subir.
      imagenDiapo = subida.datos.imagen;
      fotoPendienteDiapo = null;
    }
    if (fotoPendienteMovil) {
      $("[data-error-foto-movil]").textContent = "Subiendo la foto para celular…";
      const subida = await subirFotoCarrusel(fotoPendienteMovil);
      if (siSeCerro(subida.status)) return;
      if (!subida.ok) {
        $("[data-error-foto-movil]").textContent = subida.datos.message || "No se pudo subir la foto para celular.";
        return;
      }
      $("[data-error-foto-movil]").textContent = "";
      imagenMovilDiapo = subida.datos.imagen;
      fotoPendienteMovil = null;
    }
    const anterior = indiceDiapo === null ? null : portada!.diapositivas[indiceDiapo];
    const diapo: Diapo = {
      ...(anterior?.id ? { id: anterior.id } : {}),
      imagen: imagenDiapo,
      imagenAlt: t("imagenAlt"),
      ...(imagenMovilDiapo ? { imagenMovil: imagenMovilDiapo } : {}),
      enfoque: (t("enfoque") || "centro") as Diapo["enfoque"],
      antetitulo: t("antetitulo"),
      titulo: t("titulo"),
      subtitulo: t("subtitulo"),
      texto: t("texto"),
      boton: { texto: t("botonTexto"), enlace: t("enlace") },
    };
    const lista = [...portada!.diapositivas];
    const posicion = indiceDiapo === null ? lista.length : indiceDiapo;
    if (indiceDiapo === null) lista.push(diapo);
    else lista[indiceDiapo] = diapo;
    const r = await guardarPortada({ ...portada!, diapositivas: lista }, "Guardado. La portada se actualiza en unos segundos.");
    if (r.ok) return editorDiapo().close();
    let marcados = 0;
    for (const [clave, texto] of Object.entries(r.errores ?? {})) {
      const [n, campo] = clave.split(".");
      if (Number(n) !== posicion || !campo) continue;
      marcados++;
      if (campo === "imagen") $("[data-error-foto-diapo]").textContent = texto;
      if (campo === "imagenMovil") $("[data-error-foto-movil]").textContent = texto;
      const lugar = f.querySelector<HTMLElement>(`[data-error-diapo="${campo}"]`);
      if (lugar) lugar.textContent = texto;
      f.querySelector(`[name="${campo}"]`)?.setAttribute("aria-invalid", "true");
    }
    errorDe(f, marcados ? "Revisa los campos marcados." : r.message || "No se pudo guardar.");
  });
});

// ─────────────────────────── pedidos ───────────────────────────

const ESTADOS: Record<string, [string, string]> = {
  pagada: ["Pagado", "pa-etiqueta pa-etiqueta--ok"],
  "en-revision": ["Revisar pago", "pa-etiqueta pa-etiqueta--alerta"],
  pendiente: ["Pendiente", "pa-etiqueta"],
  rechazada: ["Rechazado", "pa-etiqueta"],
  anulada: ["Anulado", "pa-etiqueta"],
};

async function cargarPedidos() {
  const todos = $<HTMLInputElement>("[data-pedidos-todos]").checked;
  const r = await obtener<{ pedidos: Pedido[]; puedeAnular?: boolean }>(`${API}/pedidos${todos ? "?todos=1" : ""}`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudieron cargar los pedidos.");
  const lista = r.datos.pedidos;
  const puedeAnular = r.datos.puedeAnular === true;
  const porEnviar = lista.filter((p) => p.estado === "pagada" && !p.enviado && p.requiereDespacho && !p.anulado).length;
  $("[data-resumen-pedidos]").textContent = lista.length
    ? `${lista.length} pedidos · ${porEnviar} por despachar`
    : "Todavía no hay pedidos pagados.";
  const fecha = (iso: string) => new Date(iso).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });
  $("[data-lista-pedidos]").replaceChildren(
    ...lista.map((p) => {
      const li = crear("li", p.anulado ? "pa-pedido pa-pedido--anulado" : "pa-pedido");
      const cabeza = crear("div", "pa-pedido__cabeza");
      const [txt, clase] = ESTADOS[p.estado] ?? [p.estado, "pa-etiqueta"];
      const izquierda = crear("div");
      izquierda.append(crear("strong", "", fecha(p.creado)), document.createTextNode(" "));
      if (p.anulado) izquierda.append(crear("span", "pa-etiqueta pa-etiqueta--alerta", "Anulado"));
      else izquierda.append(crear("span", clase, txt));
      const esRetiroP = p.despacho?.forma === "retiro";
      if (p.enviado && !p.anulado) izquierda.append(document.createTextNode(" "), crear("span", "pa-etiqueta pa-etiqueta--ok", esRetiroP ? "Entregado" : "Enviado"));
      cabeza.append(izquierda, crear("span", "pa-pedido__total", formatearPrecio(p.monto)));
      li.append(cabeza);
      const c = p.comprador ?? {};
      const dato = (t: string) => li.append(crear("p", "pa-pedido__dato", t));
      dato(`${String(c.nombre ?? "")} · ${p.email}${c.telefono ? " · " + String(c.telefono) : ""}`);
      const retiro = esRetiroP;
      if (retiro) {
        const r = p.despacho!.retiro;
        dato(`Entrega: ${r ? textoRetiro(r) : "retiro"} — el comprador retira (sin despacho). Coordina el día y la hora con él.`);
      } else if (p.requiereDespacho) dato(`Despacho: ${String(c.direccion ?? "")}, ${String(c.comuna ?? "")}, ${String(c.region ?? "")}`);
      if (p.despacho && !retiro) {
        const zona = nombreZona(p.despacho.zona);
        const enZona = zona ? ` · ${zona}` : "";
        if (p.despacho.forma === "al-recibir") dato(`Despacho por pagar: lo paga el comprador al recibir${enZona}.`);
        else if (p.despacho.costo > 0) dato(`Despacho cobrado: ${formatearPrecio(p.despacho.costo)}${enZona}`);
        else dato(`Despacho gratis${p.despacho.gratisPorMonto ? " (compra sobre el monto)" : ""}${enZona}`);
      }
      if (c.notas) dato(`Notas: ${String(c.notas)}`);
      if (p.lineas?.length) {
        const ul = crear("ul");
        for (const l of p.lineas) ul.append(crear("li", "", `${l.nombre} × ${l.cantidad} — ${formatearPrecio(l.subtotal)}`));
        li.append(ul);
      }
      if (p.tieneDigitales) dato("Incluye cursos o patrones: envía el material al correo del comprador.");
      dato(`Pedido ${p.orden}`);
      const conResenas = !$('[data-tab="resenas"]').hidden;
      if (conResenas && p.resenaPedida) dato(`Se le pidió su opinión: ${fecha(p.resenaPedida)}`);
      if (p.anulado) {
        dato(
          `Anulado el ${fecha(p.anulado.fecha)} por ${p.anulado.por}. ` +
            (p.anulado.stockDevuelto ? "Los productos volvieron al stock. " : "") +
            "Ya no cuenta en las ventas. Si cobraste, la devolución del dinero se hace en Flow o Mercado Pago."
        );
      }
      const botones = crear("div", "pa-mensaje__botones");
      if (p.estado === "pagada" && !p.anulado) {
        const b = crear("button", p.enviado ? "pa-boton pa-boton--suave pa-boton--chico" : "pa-boton pa-boton--chico", p.enviado ? (esRetiroP ? "Desmarcar entregado" : "Desmarcar enviado") : esRetiroP ? "Marcar como entregado" : "Marcar como enviado");
        b.type = "button";
        b.dataset.guia = "marcar-enviado";
        b.addEventListener("click", async () => {
          b.disabled = true;
          const r2 = await enviar<{ resenaPedida?: string | null }>(`${API}/pedidos`, { accion: "marcar-enviado", orden: p.orden, enviado: !p.enviado });
          if (siSeCerro(r2.status)) return;
          if (!r2.ok) {
            b.disabled = false;
            return avisar(r2.datos.message || "No se pudo actualizar.");
          }
          if (!p.enviado && !p.resenaPedida && r2.datos.resenaPedida) avisar("Listo. Al comprador le llegó un correo para que opine cuando lo reciba.");
          await cargarPedidos();
        });
        botones.append(b);
      }
      // Pedir (o volver a pedir) la opinión a mano: por ejemplo, pedidos enviados antes de activar las reseñas.
      if (conResenas && p.estado === "pagada" && p.enviado && !p.anulado) {
        const pedir = crear("button", "pa-boton pa-boton--suave pa-boton--chico", p.resenaPedida ? "Volver a pedir reseña" : "Pedir reseña");
        pedir.type = "button";
        pedir.dataset.guia = "pedir-resena";
        pedir.addEventListener("click", async () => {
          if (p.resenaPedida && !confirm(`Ya le pediste su opinión el ${fecha(p.resenaPedida)}. ¿Enviarle el correo otra vez?`)) return;
          pedir.disabled = true;
          const r2 = await enviar(`${API}/pedidos`, { accion: "pedir-resena", orden: p.orden });
          if (siSeCerro(r2.status)) return;
          if (!r2.ok) {
            pedir.disabled = false;
            return avisar(r2.datos.message || "No se pudo enviar el correo.");
          }
          avisar("Listo. Le enviamos el correo para que opine.");
          await cargarPedidos();
        });
        botones.append(pedir);
      }
      if (puedeAnular && !p.anulado) {
        const anular = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Anular pedido");
        anular.type = "button";
        anular.dataset.guia = "anular-pedido";
        anular.addEventListener("click", async () => {
          const ok = confirm(
            `¿Anular el pedido ${p.orden} por ${formatearPrecio(p.monto)}?\n\n` +
              "• Deja de contar en las ventas del Resumen.\n" +
              "• Sus productos vuelven al stock.\n" +
              "• NO devuelve el dinero: eso se hace en Flow o Mercado Pago.\n\n" +
              "Úsalo para devoluciones o pedidos de prueba."
          );
          if (!ok) return;
          anular.disabled = true;
          const r2 = await enviar(`${API}/pedidos`, { accion: "anular", orden: p.orden });
          if (siSeCerro(r2.status)) return;
          if (!r2.ok) {
            anular.disabled = false;
            return avisar(r2.datos.message || "No se pudo anular.");
          }
          avisar("Pedido anulado.");
          await cargarPedidos();
        });
        botones.append(anular);
      }
      if (puedeAnular && p.anulado) {
        const borrar = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Borrar");
        borrar.type = "button";
        borrar.addEventListener("click", async () => {
          if (!confirm(`¿Borrar para siempre el pedido ${p.orden}? Desaparece de la lista y no se puede deshacer.`)) return;
          borrar.disabled = true;
          const r2 = await enviar(`${API}/pedidos`, { accion: "borrar", orden: p.orden });
          if (siSeCerro(r2.status)) return;
          if (!r2.ok) {
            borrar.disabled = false;
            return avisar(r2.datos.message || "No se pudo borrar.");
          }
          avisar("Pedido borrado.");
          await cargarPedidos();
        });
        botones.append(borrar);
      }
      if (botones.childElementCount) li.append(botones);
      return li;
    })
  );
}
$("[data-pedidos-todos]").addEventListener("change", cargarPedidos);

// ─────────────────────────── despacho ───────────────────────────

let despachoBase = { detallePorPagar: "", comunasRM: [] as string[], regiones: [] as string[] };
const formDespacho = $<HTMLFormElement>('[data-form="despacho"]');
/** "3.500", "$3500" o "3 500" → 3500. Vacío → null. */
const leerPesos = (v: FormDataEntryValue | null): number | null => {
  const t = String(v ?? "").replace(/[^0-9]/g, "");
  return t ? Number(t) : null;
};
const mostrarPesos = (n: number | null) => (n === null ? "" : n.toLocaleString("es-CL"));
const marcadas = (tipo: "comunas" | "regiones") =>
  $$<HTMLInputElement>(`[data-casillas-${tipo}] input:checked`, formDespacho).map((c) => c.value);

const zonasAlRecibir = () => $$<HTMLInputElement>("[data-casillas-alrecibir] input:checked", formDespacho).map((c) => c.value as ZonaDespacho);

function tarifasDelFormulario(): Record<string, unknown> {
  const d = new FormData(formDespacho);
  const alRecibirZonas = zonasAlRecibir();
  return {
    pagarAhora: d.get("pagarAhora") === "on",
    pagarAlRecibir: d.get("pagarAhora") !== "on" || alRecibirZonas.length > 0,
    alRecibirZonas,
    retiro: {
      activo: d.get("retiroActivo") === "on",
      nombre: String(d.get("retiroNombre") ?? ""),
      comuna: String(d.get("retiroComuna") ?? ""),
      direccion: String(d.get("retiroDireccion") ?? ""),
      instrucciones: String(d.get("retiroInstrucciones") ?? ""),
      direccionSoloEnCorreo: d.get("retiroSoloCorreo") === "on",
    },
    centro: leerPesos(d.get("centro")) ?? "",
    alejada: leerPesos(d.get("alejada")) ?? "",
    cercana: leerPesos(d.get("cercana")) ?? "",
    extrema: leerPesos(d.get("extrema")) ?? "",
    comunasCentro: marcadas("comunas"),
    regionesCercanas: marcadas("regiones"),
    gratisDesde: leerPesos(d.get("gratisDesde")),
    mostrarValores: d.get("mostrarValores") === "on",
  };
}

function contarCasillas() {
  for (const tipo of ["comunas", "regiones"] as const) {
    const todas = $$<HTMLInputElement>(`[data-casillas-${tipo}] input`, formDespacho);
    const n = todas.filter((c) => c.checked).length;
    $(`[data-cuenta-${tipo}]`, formDespacho).textContent = `${n} de ${todas.length}`;
    const maestra = $<HTMLInputElement>(`[data-todas="${tipo}"]`, formDespacho);
    maestra.checked = n === todas.length;
    maestra.indeterminate = n > 0 && n < todas.length;
  }
}

function vistaDespacho() {
  const t = tarifasDelFormulario();
  $("[data-despacho-tarifas]").hidden = t.pagarAhora !== true;
  contarCasillas();
  const num = (x: unknown) => (typeof x === "number" ? x : 0);
  $("[data-retiro-campos]").hidden = !(t.retiro as { activo: boolean }).activo;
  const tx = textosDespacho(
    {
      pagarAhora: t.pagarAhora === true,
      pagarAlRecibir: t.pagarAlRecibir === true,
      alRecibirZonas: t.alRecibirZonas as ZonaDespacho[],
      retiro: t.retiro as TarifasDespacho["retiro"],
      centro: num(t.centro), alejada: num(t.alejada), cercana: num(t.cercana), extrema: num(t.extrema),
      comunasCentro: t.comunasCentro as string[], regionesCercanas: t.regionesCercanas as string[],
      gratisDesde: (t.gratisDesde as number | null) ?? null,
      mostrarValores: t.mostrarValores === true,
    },
    despachoBase.detallePorPagar
  );
  $("[data-despacho-vista-corto]").textContent = `Texto sugerido para la franja de arriba (se cambia en Diseño y textos): “${tx.corto}”`;
  $("[data-despacho-vista-ficha]").textContent = `Ficha del producto: “${tx.ficha}”`;
  $("[data-despacho-vista-detalle]").textContent = `Carrito y Términos: “${tx.detalle}”`;
}

function casillas(tipo: "comunas" | "regiones", nombres: string[], marcadasAhora: string[]) {
  $(`[data-casillas-${tipo}]`, formDespacho).replaceChildren(
    ...nombres.map((n) => {
      const l = crear("label", "pa-casilla");
      const c = crear("input");
      c.type = "checkbox";
      c.value = n;
      c.checked = marcadasAhora.includes(n);
      l.append(c, document.createTextNode(" " + n));
      return l;
    })
  );
}

// Zonas para "pagar al recibir" y nombres del retiro: fijos, se dibujan una vez.
$("[data-casillas-alrecibir]", formDespacho).replaceChildren(
  ...IDS_ZONAS.map((z) => {
    const l = crear("label", "pa-casilla");
    const c = crear("input");
    c.type = "checkbox";
    c.value = z;
    l.append(c, document.createTextNode(" " + nombreZona(z)));
    return l;
  })
);
$("[data-retiro-nombres]", formDespacho).replaceChildren(
  ...NOMBRES_RETIRO.map((n) => {
    const o = crear("option", "", n);
    o.value = n;
    return o;
  })
);

function llenarDespacho(t: TarifasDespacho) {
  $<HTMLInputElement>('input[name="pagarAhora"]', formDespacho).checked = t.pagarAhora;
  const zonas = t.alRecibirZonas ?? IDS_ZONAS;
  for (const c of $$<HTMLInputElement>("[data-casillas-alrecibir] input", formDespacho)) c.checked = zonas.includes(c.value as ZonaDespacho);
  const r = t.retiro;
  $<HTMLInputElement>('input[name="retiroActivo"]', formDespacho).checked = r?.activo === true;
  $<HTMLSelectElement>('select[name="retiroNombre"]', formDespacho).value = r?.nombre ?? NOMBRES_RETIRO[0];
  $<HTMLInputElement>('input[name="retiroComuna"]', formDespacho).value = r?.comuna ?? "";
  $<HTMLInputElement>('input[name="retiroDireccion"]', formDespacho).value = r?.direccion ?? "";
  $<HTMLTextAreaElement>('textarea[name="retiroInstrucciones"]', formDespacho).value = r?.instrucciones ?? "";
  $<HTMLInputElement>('input[name="retiroSoloCorreo"]', formDespacho).checked = r?.direccionSoloEnCorreo !== false;
  for (const z of ["centro", "alejada", "cercana", "extrema"] as const) $<HTMLInputElement>(`input[name="${z}"]`, formDespacho).value = mostrarPesos(t[z]);
  $<HTMLInputElement>('input[name="gratisDesde"]', formDespacho).value = mostrarPesos(t.gratisDesde);
  $<HTMLInputElement>('input[name="mostrarValores"]', formDespacho).checked = t.mostrarValores !== false;
  casillas("comunas", despachoBase.comunasRM, t.comunasCentro);
  casillas("regiones", despachoBase.regiones, t.regionesCercanas);
  const tx = textosDespacho(t, despachoBase.detallePorPagar);
  $("[data-despacho-resumen]").textContent = (t.pagarAhora ? tx.corto : "Por pagar") + (r?.activo ? ` · ${textoRetiro(r)}` : "");
  vistaDespacho();
}

async function cargarDespacho() {
  const r = await obtener<{ tarifas: TarifasDespacho; detallePorPagar: string; comunasRM: string[]; regiones: string[] }>(`${API}/despacho`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo cargar el despacho.");
  despachoBase = { detallePorPagar: r.datos.detallePorPagar, comunasRM: r.datos.comunasRM, regiones: r.datos.regiones };
  errorDe(formDespacho);
  llenarDespacho(r.datos.tarifas);
}

// "Seleccionar todas" marca o desmarca solo las que se ven (respeta el buscador).
for (const maestra of $$<HTMLInputElement>("[data-todas]", formDespacho)) {
  maestra.addEventListener("change", () => {
    for (const c of $$<HTMLInputElement>(`[data-casillas-${maestra.dataset.todas}] label:not([hidden]) input`, formDespacho)) c.checked = maestra.checked;
    vistaDespacho();
  });
}
$<HTMLInputElement>("[data-buscar-comuna]", formDespacho).addEventListener("input", (e) => {
  const q = (e.currentTarget as HTMLInputElement).value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const l of $$<HTMLLabelElement>("[data-casillas-comunas] label", formDespacho)) {
    l.hidden = !!q && !l.textContent!.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(q);
  }
});
formDespacho.addEventListener("input", vistaDespacho);
formDespacho.addEventListener("change", vistaDespacho);
formDespacho.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorDe(formDespacho);
  const tarifas = tarifasDelFormulario();
  await conBoton(formDespacho, async () => {
    const r = await enviar<{ tarifas: TarifasDespacho; errores?: Record<string, string> }>(`${API}/despacho`, { accion: "guardar", tarifas });
    if (siSeCerro(r.status)) return;
    if (!r.ok) {
      const errores = Object.values(r.datos.errores ?? {});
      return errorDe(formDespacho, errores.length ? errores[0] : r.datos.message || "No se pudo guardar.");
    }
    llenarDespacho(r.datos.tarifas);
    avisar("Despacho guardado. La tienda lo muestra en unos segundos.");
  });
});

// ─────────────────────────── resumen (métricas) ───────────────────────────

const pedidosTxt = (n: number) => `${n} ${n === 1 ? "pedido" : "pedidos"}`;
const NOMBRE_MEDIO: Record<string, string> = { flow: "Flow", mercadopago: "Mercado Pago" };

// Tipo de gráfico elegido en cada panel (se recuerda en este navegador).
const tipos = {
  tiempo: preferencia<TipoTiempo>("tiempo", ["barras", "linea"], "barras"),
  anios: preferencia<TipoTiempo>("anios", ["barras", "linea"], "barras"),
  productos: preferencia<TipoPartes>("productos", ["lista", "barras", "torta"], "lista"),
  medios: preferencia<TipoPartes>("medios", ["lista", "barras", "torta"], "torta"),
};
type ClaveTipo = keyof typeof tipos;
function marcarTipos() {
  for (const grupo of $$("[data-tipo-grafico]")) {
    const clave = grupo.dataset.tipoGrafico as ClaveTipo;
    for (const b of $$<HTMLButtonElement>("button", grupo)) b.setAttribute("aria-pressed", String(b.dataset.tipo === tipos[clave]));
  }
}
for (const grupo of $$("[data-tipo-grafico]")) {
  for (const b of $$<HTMLButtonElement>("button", grupo)) {
    b.addEventListener("click", () => {
      const clave = grupo.dataset.tipoGrafico as ClaveTipo;
      (tipos as Record<string, string>)[clave] = b.dataset.tipo!;
      guardarPreferencia(clave, b.dataset.tipo!);
      marcarTipos();
      if (clave === "anios") dibujarComparacionActual();
      else if (rangoActual) mostrarRango(rangoActual);
    });
  }
}
marcarTipos();

// ─── sitio en construcción (cuadro en Resumen + banda arriba) ───

interface EstadoConstruccion { activo: boolean; forzado: boolean; previa: boolean; por?: string; fecha?: string; puedeCambiar?: boolean; pideClave?: boolean; puedeActivar?: boolean }

function mostrarConstruccion(d: EstadoConstruccion) {
  $("[data-construccion-banda]").hidden = !d.activo;
  // Invitada sin clave propia: ve el estado, sin botón ni «Cambiar», y puede activar un código del dueño.
  // Con su clave: botón + campo para escribirla. El dueño: botón sin clave.
  const puede = d.puedeCambiar !== false;
  $("[data-construccion-activar]").hidden = !(d.puedeActivar === true && !d.forzado);
  $("[data-ir-construccion]").hidden = !puede;
  const cajaClave = $("[data-construccion-clave-caja]");
  cajaClave.hidden = !(puede && d.pideClave === true && !d.forzado);
  $<HTMLInputElement>("[data-construccion-clave]").value = "";
  const estado = $("[data-construccion-estado]");
  const titulo = $("[data-construccion-titulo]");
  const detalle = $("[data-construccion-detalle]");
  const boton = $<HTMLButtonElement>("[data-construccion-boton]");
  estado.classList.toggle("pa-revision--alerta", d.activo);
  const quien = d.por && d.fecha
    ? ` Lo cambió ${d.por} el ${new Date(d.fecha).toLocaleString("es-CL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}.`
    : "";
  if (!d.activo) {
    titulo.textContent = tm("Tu tienda está abierta ✓");
    detalle.textContent = tm("Si necesitas cerrarla un tiempo (vacaciones, cambios grandes), puedes mostrar el aviso «Sitio en construcción». Tus datos y pedidos no se borran." + quien);
    boton.textContent = "Mostrar aviso de construcción";
    boton.dataset.activo = "true";
    boton.hidden = !puede;
    if (!puede) detalle.textContent = tm("Para cerrar la tienda necesitas un código del dueño del panel.") + quien;
    return;
  }
  titulo.textContent = tm("Tu tienda muestra el aviso «Sitio en construcción»");
  const tu = d.previa ? tm(" Tú sí ves la tienda con «Ver tienda» (vista previa).") : "";
  if (d.forzado) {
    detalle.textContent = tm("Los clientes no pueden ver productos ni comprar. Está encendido desde Cloudflare: para abrir la tienda, pídeselo a quien administra el sitio.") + tu;
    boton.hidden = true;
    return;
  }
  detalle.textContent = "Los clientes no pueden ver productos ni comprar." + quien + tu +
    (puede ? "" : " Para abrirla necesitas un código del dueño del panel.");
  boton.textContent = tm("Abrir la tienda al público");
  boton.dataset.activo = "false";
  boton.hidden = !puede;
}

async function cargarConstruccion() {
  if ($("[data-construccion]").hidden) return;
  const r = await obtener<EstadoConstruccion>(`${API}/construccion`);
  if (siSeCerro(r.status)) return;
  if (r.ok) mostrarConstruccion(r.datos);
}

$("[data-construccion-boton]").addEventListener("click", async (e) => {
  const b = e.currentTarget as HTMLButtonElement;
  const activo = b.dataset.activo === "true";
  const pregunta = activo
    ? tm("¿Mostrar el aviso «Sitio en construcción»? Los clientes no podrán ver productos ni comprar hasta que vuelvas a abrir la tienda.")
    : tm("¿Abrir la tienda al público? Todos podrán ver productos y comprar.");
  const campoClave = $<HTMLInputElement>("[data-construccion-clave]");
  const pideClave = !$("[data-construccion-clave-caja]").hidden;
  const clave = campoClave.value.trim();
  if (pideClave && !clave) {
    campoClave.focus();
    return avisar(tm("Escribe tu clave para abrir o cerrar la tienda."));
  }
  if (!confirm(pregunta)) return;
  b.disabled = true;
  const r = await enviar<EstadoConstruccion>(`${API}/construccion`, { accion: "cambiar", activo, ...(pideClave ? { clave } : {}) });
  b.disabled = false;
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    campoClave.value = "";
    return avisar(r.datos.message || "No se pudo cambiar. Intenta de nuevo.");
  }
  mostrarConstruccion(r.datos);
  avisar(activo ? "Listo: aviso encendido. Puede tardar hasta un minuto en verse en todos lados." : tm("Listo: tienda abierta. Puede tardar hasta un minuto en verse en todos lados."));
});

$<HTMLFormElement>('[data-form="activar-construccion"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  errorDe(f);
  const d = new FormData(f);
  const nueva = String(d.get("nueva") || "").trim();
  if (nueva.length < 8) return errorDe(f, "Tu clave debe tener al menos 8 caracteres.");
  if (nueva !== String(d.get("repetir") || "").trim()) return errorDe(f, "Las claves no coinciden.");
  await conBoton(f, async () => {
    const r = await enviar<EstadoConstruccion>(`${API}/construccion`, { accion: "activar", codigo: String(d.get("codigo") || ""), clave: nueva });
    if (siSeCerro(r.status)) return;
    if (!r.ok) return errorDe(f, (r.datos as { message?: string }).message || "No se pudo activar.");
    f.reset();
    mostrarConstruccion(r.datos);
    avisar(tm("Listo: ya puedes abrir y cerrar la tienda con tu clave. Guárdala bien."));
  });
});

$("[data-ir-construccion]").addEventListener("click", async () => {
  await abrirPestana("resumen");
  $("[data-construccion]").scrollIntoView({ block: "center" });
});

async function cargarResumen() {
  // Modo servicios: el Resumen solo tiene el estado del sitio y las visitas.
  if (MODO === "servicios") return void cargarVisitas();
  const r = await obtener<ResumenPanel>(`${API}/resumen`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo cargar el resumen.");
  const d = r.datos;
  const kpi = (k: string, valor: string) => ($(`[data-kpi="${k}"]`).textContent = valor);
  const nota = (k: string) => $(`[data-kpi-nota="${k}"]`);
  kpi("hoy", formatearPrecio(d.periodos.hoy.ventas));
  nota("hoy").textContent = pedidosTxt(d.periodos.hoy.pedidos);
  kpi("d7", formatearPrecio(d.periodos.d7.ventas));
  nota("d7").textContent = `${pedidosTxt(d.periodos.d7.pedidos)} · ${textoVariacion(d.variacion7)}`;
  kpi("d30", formatearPrecio(d.periodos.d30.ventas));
  nota("d30").textContent = pedidosTxt(d.periodos.d30.pedidos);
  kpi("ticket", d.periodos.d30.pedidos ? formatearPrecio(d.periodos.d30.ticket) : "—");

  const aviso = $("[data-resumen-despacho]");
  aviso.hidden = !d.porDespachar;
  $("[data-resumen-despacho-texto]").textContent =
    d.porDespachar === 1 ? "Tienes 1 pedido por despachar." : `Tienes ${d.porDespachar} pedidos por despachar.`;

  hoyNegocio = d.hoy;
  resumenActual = d;
  void cargarVisitas();
  mostrarAnual(d.anual);
  const f = formPeriodo();
  if (!f.desde.value) aplicarAtajo("30");
  else await cargarRango();
}

// ─── pagos de monto libre (v0.49) ───

interface PagoRecibido {
  orden: string; fecha: string; nombre: string; email: string; concepto: string; detalle: string; monto: number; proveedor: string; medio?: string;
  documento?: "boleta" | "factura"; neto?: number; iva?: number;
  factura?: { rut: string; razonSocial: string; giro: string; direccion: string };
}
const NOMBRE_PROVEEDOR: Record<string, string> = { flow: "Flow", mercadopago: "Mercado Pago" };

async function cargarPagos() {
  const lista = $("[data-pagos-lista]");
  const nota = $("[data-pagos-nota]");
  const r = await obtener<{ pagos: PagoRecibido[]; hayMas: boolean }>(`${API}/pagos`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    nota.textContent = "No se pudieron cargar los pagos. Toca Actualizar.";
    return;
  }
  lista.replaceChildren(
    ...r.datos.pagos.map((p) => {
      const li = crear("li", "pa-pago");
      li.append(
        crear("strong", "", `${formatearPrecio(p.monto)} · ${p.nombre}`),
        crear("div", "pa-fila__datos", `${p.concepto}${p.detalle ? ` — ${p.detalle}` : ""}`),
        crear("div", "pa-fila__datos pa-tenue", `${diaHora(p.fecha)} · ${p.medio === "transferencia" ? "Transferencia (Flow)" : NOMBRE_PROVEEDOR[p.proveedor] ?? p.proveedor} · ${p.email} · orden ${p.orden}`)
      );
      // v0.50.6: qué documento emitir y, si es factura, los datos para el SII.
      if (p.documento) {
        const desglose = typeof p.neto === "number" && typeof p.iva === "number" ? ` · neto ${formatearPrecio(p.neto)} + IVA ${formatearPrecio(p.iva)}` : "";
        li.append(crear("div", "pa-fila__datos", `${p.documento === "factura" ? "Emitir factura" : "Emitir boleta"}${desglose}`));
      }
      if (p.factura) {
        li.append(crear("div", "pa-fila__datos pa-tenue", `RUT ${p.factura.rut} · ${p.factura.razonSocial} · ${p.factura.giro} · ${p.factura.direccion}`));
      }
      return li;
    })
  );
  nota.textContent = !r.datos.pagos.length
    ? "Todavía no hay pagos."
    : r.datos.hayMas
      ? "Se muestran los 100 más recientes. Los anteriores están en tu cuenta de Flow o Mercado Pago."
      : "";
}
$("[data-pagos-recargar]").addEventListener("click", cargarPagos);

// ─── visitas (Cloudflare Web Analytics) ───

interface Parte { nombre: string; valor: number }
interface Visitas {
  conectadas: boolean;
  message?: string;
  dias: number;
  visitas: number;
  paginas: number;
  porDia: { dia: string; visitas: number; paginas: number }[];
  masVistas: Parte[];
  paises: Parte[];
  dispositivos: Parte[];
  origenes: Parte[];
  generado: string;
}
let resumenActual: ResumenPanel | null = null;
let diasVisitas = Number(preferencia<string>("visitas", ["7", "30"], "7"));
const entero = (n: number) => n.toLocaleString("es-CL");
const regiones = (() => {
  try {
    return new Intl.DisplayNames(["es"], { type: "region" });
  } catch {
    return null;
  }
})();
const nombrePais = (c: string) => (c && regiones ? regiones.of(c.toUpperCase()) ?? c : c || "Desconocido");
const DISPOSITIVOS: Record<string, string> = { desktop: "Computador", mobile: "Celular", tablet: "Tablet", smarttv: "Televisor" };
function nombrePagina(ruta: string): string {
  if (ruta === "/") return "Inicio";
  if (ruta === "/tienda/") return "Tienda (todo)";
  if (ruta === "/carrito/") return "Carrito";
  const legible = (s: string) => decodeURIComponent(s).replace(/-/g, " ");
  const m = ruta.match(/^\/(tienda|producto)\/([^/]+)\/?$/);
  if (m) return `${m[1] === "tienda" ? "Categoría" : "Producto"}: ${legible(m[2])}`;
  return ruta;
}

function marcarPeriodoVisitas() {
  for (const b of $$<HTMLButtonElement>("[data-visitas-periodo] button")) b.setAttribute("aria-pressed", String(Number(b.dataset.dias) === diasVisitas));
}
for (const b of $$<HTMLButtonElement>("[data-visitas-periodo] button")) {
  b.addEventListener("click", () => {
    diasVisitas = Number(b.dataset.dias);
    guardarPreferencia("visitas", String(diasVisitas));
    marcarPeriodoVisitas();
    void cargarVisitas();
  });
}
marcarPeriodoVisitas();

// ─────────────────────────── revisión de pagos ───────────────────────────

interface AlertaPagoPanel {
  tipo: "ajeno" | "monto" | "sin-confirmar" | "no-en-flow";
  orden: string;
  monto?: number;
  montoFlow?: number;
  fecha: string;
  pagador?: string;
}
interface RevisionPanel {
  conectado: boolean;
  sandbox?: boolean;
  revisado?: string;
  dias?: number;
  pagosFlow?: number;
  pedidosTienda?: number;
  alertas?: AlertaPagoPanel[];
  error?: string;
  /** Últimos pagos que no se pudieron iniciar, con el motivo en palabras simples (v0.43.1). */
  erroresInicio?: { proveedor: "flow" | "mercadopago"; fecha: string; motivo: string }[];
}

/** Avisos de pagos que no se pudieron iniciar (Flow o Mercado Pago), arriba de la revisión. */
function pintarErroresInicio(errores: RevisionPanel["erroresInicio"]) {
  const ul = $("[data-revision-errores]");
  const lista = errores ?? [];
  ul.hidden = lista.length === 0;
  ul.replaceChildren(
    ...lista.map((e) => {
      const li = crear("li", "pa-fila pa-fila--correo pa-fila--boletin pa-fila--alerta");
      const info = crear("div");
      const nombre = e.proveedor === "flow" ? "Flow" : "Mercado Pago";
      const cuando = new Date(e.fecha).toLocaleString("es-CL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      info.append(crear("div", "pa-fila__nombre", `${nombre}: un pago no se pudo iniciar (${cuando})`));
      info.append(crear("p", "pa-chico", e.motivo));
      info.append(crear("p", "pa-tenue pa-chico", "El cliente vio «No se pudo iniciar el pago». El aviso se borra solo cuando un pago con este medio funcione."));
      li.append(info);
      return li;
    })
  );
}

const TEXTO_ALERTA: Record<AlertaPagoPanel["tipo"], { titulo: string; ayuda: string }> = {
  ajeno: {
    titulo: "Cobro en Flow que no salió de la tienda",
    ayuda: "Alguien creó este cobro con las claves de Flow por fuera del sitio. Si no lo reconoces, cambia las claves en Flow y avisa a quien mantiene el sitio.",
  },
  monto: {
    titulo: "Flow cobró un monto distinto al del pedido",
    ayuda: "Revisa el pedido en Flow antes de despacharlo.",
  },
  "sin-confirmar": {
    titulo: "Pagado en Flow, pero el pedido sigue pendiente en la tienda",
    ayuda: "El aviso de Flow no llegó. El cliente sí pagó: revisa el pedido y despáchalo.",
  },
  "no-en-flow": {
    titulo: "Pedido pagado en la tienda que Flow no reconoce",
    ayuda: "No despaches hasta confirmar el pago en tu cuenta de Flow.",
  },
};

const pesos = (n?: number) => (typeof n === "number" ? formatearPrecio(n) : "—");

async function cargarRevision(forzar = false) {
  const caja = $("[data-revision]");
  if (caja.hidden) return;
  const estado = $("[data-revision-estado]");
  const titulo = $("[data-revision-titulo]");
  const detalle = $("[data-revision-detalle]");
  const lista = $("[data-revision-alertas]");
  if (forzar) {
    titulo.textContent = "Revisando con Flow…";
    detalle.textContent = "";
  }
  const r = await obtener<RevisionPanel>(`${API}/revision-pagos${forzar ? "?forzar=1" : ""}`);
  if (siSeCerro(r.status)) return;
  estado.classList.remove("pa-revision--alerta", "pa-revision--neutro");
  lista.replaceChildren();
  if (!r.ok) {
    estado.classList.add("pa-revision--neutro");
    titulo.textContent = "No se pudo hacer la revisión.";
    detalle.textContent = r.datos.message || "";
    return;
  }
  const d = r.datos;
  pintarErroresInicio(d.erroresInicio);
  if (!d.conectado) {
    estado.classList.add("pa-revision--neutro");
    titulo.textContent = "Flow todavía no está conectado.";
    detalle.textContent = "Cuando se conecte tu cuenta de Flow, aquí verás si los cobros cuadran con los pedidos.";
    return;
  }
  const cuando = d.revisado ? new Date(d.revisado).toLocaleString("es-CL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "";
  const modo = d.sandbox ? " (modo de prueba de Flow)" : "";
  if (d.error) {
    estado.classList.add("pa-revision--neutro");
    titulo.textContent = "No se pudo consultar a Flow ahora.";
    detalle.textContent = `${d.error}${modo}`;
    return;
  }
  const alertas = d.alertas ?? [];
  const periodo = `Últimos ${d.dias} días: ${d.pagosFlow} ${d.pagosFlow === 1 ? "cobro" : "cobros"} en Flow y ${d.pedidosTienda} ${d.pedidosTienda === 1 ? "pedido pagado" : "pedidos pagados"} con Flow en la tienda. Revisado el ${cuando}${modo}.`;
  if (!alertas.length) {
    titulo.textContent = "Todo cuadra ✓";
    detalle.textContent = periodo;
    return;
  }
  estado.classList.add("pa-revision--alerta");
  titulo.textContent = alertas.length === 1 ? "Hay 1 cosa que revisar" : `Hay ${alertas.length} cosas que revisar`;
  detalle.textContent = periodo;
  lista.replaceChildren(
    ...alertas.map((a) => {
      const li = crear("li", "pa-fila pa-fila--correo pa-fila--boletin");
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", TEXTO_ALERTA[a.tipo].titulo));
      const datos = crear("div", "pa-fila__datos");
      datos.append(crear("span", "", `Orden ${a.orden}`));
      if (a.monto !== undefined) datos.append(crear("span", "", `Tienda: ${pesos(a.monto)}`));
      if (a.montoFlow !== undefined) datos.append(crear("span", "", `Flow: ${pesos(a.montoFlow)}`));
      if (a.pagador) datos.append(crear("span", "", a.pagador));
      if (a.fecha) datos.append(crear("span", "", a.fecha.replace("T", " ").slice(0, 16)));
      info.append(datos, crear("p", "pa-tenue pa-chico", TEXTO_ALERTA[a.tipo].ayuda));
      li.append(info);
      return li;
    })
  );
}
$("[data-revision-ahora]").addEventListener("click", async (e) => {
  const b = e.currentTarget as HTMLButtonElement;
  b.disabled = true;
  await cargarRevision(true);
  b.disabled = false;
});

async function cargarVisitas() {
  const aviso = $("[data-visitas-aviso]");
  const datos = $("[data-visitas-datos]");
  const r = await obtener<Visitas>(`${API}/visitas?dias=${diasVisitas}`);
  if (siSeCerro(r.status)) return;
  if (r.ok && !r.datos.conectadas) {
    aviso.textContent = "Las visitas todavía no están conectadas. Quien mantiene el sitio puede activarlas con tres claves de Cloudflare; después aparecen aquí solas.";
    aviso.hidden = false;
    datos.hidden = true;
    return;
  }
  if (!r.ok) {
    aviso.textContent = r.datos.message || "No se pudieron cargar las visitas. Intenta más tarde.";
    aviso.hidden = false;
    datos.hidden = true;
    return;
  }
  const v = r.datos;
  aviso.hidden = true;
  datos.hidden = false;
  const kpi = (k: string, valor: string) => ($(`[data-kpi="${k}"]`).textContent = valor);
  kpi("visitas", entero(v.visitas));
  kpi("paginas", entero(v.paginas));
  $('[data-kpi-nota="paginas"]').textContent = v.visitas ? `${(v.paginas / v.visitas).toFixed(1).replace(".", ",")} páginas por visita` : "";
  const pedidos = resumenActual ? (v.dias === 30 ? resumenActual.periodos.d30.pedidos : resumenActual.periodos.d7.pedidos) : null;
  if (pedidos !== null && v.visitas > 0) {
    const pct = (pedidos / v.visitas) * 100;
    kpi("conversion", `${pct < 10 ? pct.toFixed(1).replace(".", ",") : Math.round(pct)} %`);
    $('[data-kpi-nota="conversion"]').textContent = `${pedidosTxt(pedidos)} de ${entero(v.visitas)} visitas`;
  } else {
    kpi("conversion", "—");
    $('[data-kpi-nota="conversion"]').textContent = "pedidos por cada 100 visitas";
  }
  const puntos = v.porDia.map((p) => ({ etiqueta: diaCorto(p.dia), detalle: fechaLarga(p.dia), ventas: p.visitas, pedidos: p.paginas }));
  const lienzo = $("[data-visitas-svg]") as unknown as SVGSVGElement;
  dibujarAdaptable("visitas", () =>
    !lienzo.closest("[hidden]") &&
    graficoTiempo(lienzo, $("[data-visitas-tooltip]"), puntos, "barras", entero, {
      segunda: (i) => `${entero(puntos[i].pedidos)} páginas vistas`,
      resumen: (total) => `Visitas por día: ${total} en total.`,
      // Pocas visitas: el eje se ajusta (0–10 sin datos), no hasta 10.000 como los montos.
      escala: { vacio: 10, enteros: true },
    })
  );
  const propio = location.hostname.replace(/^www\./, "");
  const lista = (sel: string, partes: Parte[], nombre: (s: string) => string, vacio: string) =>
    graficoPartes(
      $(sel),
      partes.map((p) => ({ nombre: nombre(p.nombre), valor: p.valor, detalle: `${entero(p.valor)} ${p.valor === 1 ? "vista" : "vistas"}` })),
      "lista",
      entero,
      vacio
    );
  lista("[data-visitas-paginas]", v.masVistas, nombrePagina, "Todavía no hay visitas.");
  lista(
    "[data-visitas-origenes]",
    v.origenes.filter((o) => o.nombre.replace(/^www\./, "") !== propio),
    (h) => (h ? h.replace(/^www\./, "").replace(/^l\.|^lm\.|^m\./, "") : "Directo o guardado"),
    "Todavía no hay visitas."
  );
  lista("[data-visitas-paises]", v.paises, nombrePais, "Todavía no hay visitas.");
  lista("[data-visitas-dispositivos]", v.dispositivos, (d) => DISPOSITIVOS[d] ?? (d || "Otro"), "Todavía no hay visitas.");
  const hora = new Date(v.generado).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  $("[data-visitas-nota]").textContent = `Datos de Cloudflare Web Analytics, sin robots. Actualizados a las ${hora}; se renuevan cada 10 minutos. Con muchas visitas, Cloudflare entrega cifras aproximadas.`;
}

// ─── explorar ventas: rango de fechas ───

let hoyNegocio = "";
let rangoActual: RangoPanel | null = null;
const formPeriodo = () =>
  $<HTMLFormElement>("[data-form-periodo]") as HTMLFormElement & { desde: HTMLInputElement; hasta: HTMLInputElement; agrupar: HTMLSelectElement };

/** Suma días a "AAAA-MM-DD" (negativo para restar). */
function moverDia(dia: string, n: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d) + n * 86400000).toISOString().slice(0, 10);
}
function aplicarAtajo(atajo: string) {
  const hoy = hoyNegocio || new Date().toISOString().slice(0, 10);
  const [a, m] = hoy.split("-").map(Number);
  const mm = (x: number) => String(x).padStart(2, "0");
  let desde = hoy, hasta = hoy, agrupar = "dia";
  if (atajo === "7") desde = moverDia(hoy, -6);
  if (atajo === "30") desde = moverDia(hoy, -29);
  if (atajo === "este-mes") desde = `${a}-${mm(m)}-01`;
  if (atajo === "mes-pasado") {
    const am = m === 1 ? a - 1 : a, mp = m === 1 ? 12 : m - 1;
    desde = `${am}-${mm(mp)}-01`;
    hasta = moverDia(`${a}-${mm(m)}-01`, -1);
  }
  if (atajo === "este-anio") { desde = `${a}-01-01`; agrupar = "mes"; }
  if (atajo === "anio-pasado") { desde = `${a - 1}-01-01`; hasta = `${a - 1}-12-31`; agrupar = "mes"; }
  const f = formPeriodo();
  f.desde.value = desde;
  f.hasta.value = hasta;
  f.agrupar.value = agrupar;
  for (const b of $$<HTMLButtonElement>("[data-atajo]")) b.setAttribute("aria-pressed", String(b.dataset.atajo === atajo));
  void cargarRango();
}
for (const b of $$<HTMLButtonElement>("[data-atajo]")) b.addEventListener("click", () => aplicarAtajo(b.dataset.atajo!));
formPeriodo().addEventListener("submit", (e) => {
  e.preventDefault();
  for (const b of $$<HTMLButtonElement>("[data-atajo]")) b.setAttribute("aria-pressed", "false");
  void cargarRango();
});

async function cargarRango() {
  const f = formPeriodo();
  const error = $("[data-error-periodo]");
  error.textContent = "";
  if (!f.desde.value || !f.hasta.value) return (error.textContent = "Elige las dos fechas.");
  if (f.desde.value > f.hasta.value) return (error.textContent = "La fecha de inicio es posterior a la de término.");
  const q = new URLSearchParams({ desde: f.desde.value, hasta: f.hasta.value, agrupar: f.agrupar.value });
  const r = await obtener<RangoPanel>(`${API}/resumen?${q}`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) return (error.textContent = r.datos.message || "No se pudo cargar ese período.");
  mostrarRango(r.datos);
}

const fechaLarga = (dia: string) => `${diaCorto(dia)} ${dia.slice(0, 4)}`;

function mostrarRango(d: RangoPanel) {
  rangoActual = d;
  const kpi = (k: string, valor: string) => ($(`[data-kpi="${k}"]`).textContent = valor);
  const nota = (k: string) => $(`[data-kpi-nota="${k}"]`);
  const aprox = $("[data-periodo-aproximado]");
  aprox.hidden = d.exacto;
  aprox.textContent = d.exacto
    ? ""
    : `Para fechas de hace más de 13 meses se cuenta por mes completo: se muestra del ${fechaLarga(d.desde)} al ${fechaLarga(d.hasta)}.`;
  kpi("rango", formatearPrecio(d.periodo.ventas));
  nota("rango").textContent = `${fechaLarga(d.desde)} – ${fechaLarga(d.hasta)} · ${d.dias} ${d.dias === 1 ? "día" : "días"}`;
  kpi("rango-pedidos", String(d.periodo.pedidos));
  nota("rango-pedidos").textContent = d.anterior ? `${d.anterior.periodo.pedidos} en el período anterior` : "";
  kpi("rango-ticket", d.periodo.pedidos ? formatearPrecio(d.periodo.ticket) : "—");
  kpi("rango-anterior", d.anterior ? formatearPrecio(d.anterior.periodo.ventas) : "—");
  nota("rango-anterior").textContent = d.anterior
    ? `${fechaLarga(d.anterior.desde)} – ${fechaLarga(d.anterior.hasta)} · ${textoVariacion(d.variacion, "ese período").replace(" vs. ese período", "")}`
    : "No hay datos suficientes para comparar.";

  const titulo = { dia: "por día", semana: "por semana", mes: "por mes" }[d.agrupar];
  $("[data-titulo-serie]").textContent = `Ventas ${titulo}`;
  const puntos = d.serie.map((p) => ({
    etiqueta: p.etiqueta,
    detalle: p.desde === p.hasta ? fechaLarga(p.desde) : `${diaCorto(p.desde)} – ${fechaLarga(p.hasta)}`,
    ventas: p.ventas,
    pedidos: p.pedidos,
  }));
  const lienzo = $("[data-grafico-svg]") as unknown as SVGSVGElement;
  dibujarAdaptable("tiempo", () => !lienzo.closest("[hidden]") && graficoTiempo(lienzo, $("[data-grafico-tooltip]"), puntos, tipos.tiempo, formatearPrecio));
  $("[data-tabla-ventas]").replaceChildren(
    ...[...puntos].reverse().map((x) => {
      const tr = crear("tr");
      tr.append(crear("td", "", x.detalle), crear("td", "", String(x.pedidos)), crear("td", "", formatearPrecio(x.ventas)));
      return tr;
    })
  );
  graficoPartes(
    $("[data-top-productos]"),
    d.topProductos.map((p) => ({ nombre: p.nombre, valor: p.ventas, detalle: `${p.unidades} ${p.unidades === 1 ? "unidad" : "unidades"} · ${formatearPrecio(p.ventas)}` })),
    tipos.productos,
    formatearPrecio
  );
  graficoPartes(
    $("[data-medios]"),
    d.medios.map((m) => ({ nombre: NOMBRE_MEDIO[m.proveedor] ?? m.proveedor, valor: m.ventas, detalle: `${pedidosTxt(m.pedidos)} · ${formatearPrecio(m.ventas)}` })),
    tipos.medios,
    formatearPrecio
  );
}

// ─── comparación por años: se puede elegir qué dos años comparar ───

let anualActual: ResumenPanel["anual"] | null = null;
function mostrarAnual(a: ResumenPanel["anual"]) {
  anualActual = a;
  $("[data-kpi-anio-titulo]").textContent = `${a.anio} a la fecha`;
  $('[data-kpi="anio"]').textContent = formatearPrecio(a.aFecha.ventas);
  $('[data-kpi-nota="anio"]').textContent = `${pedidosTxt(a.aFecha.pedidos)} · ${textoVariacion(a.variacionAnual, `mismo período ${a.anio - 1}`)}`;
  $('[data-kpi="anio-anterior"]').textContent = formatearPrecio(a.aFechaAnterior.ventas);
  $("[data-kpi-anio-anterior-titulo]").textContent = `${a.anio - 1} a la misma fecha`;
  $('[data-kpi-nota="anio-anterior"]').textContent = pedidosTxt(a.aFechaAnterior.pedidos);

  const anios = [...new Set([a.anio, a.anio - 1, ...a.anios.map((x) => x.anio)])].sort((x, y) => y - x);
  const selA = $<HTMLSelectElement>("[data-anio-a]");
  const selB = $<HTMLSelectElement>("[data-anio-b]");
  const previoA = Number(selA.value) || a.anio;
  const previoB = Number(selB.value) || a.anio - 1;
  for (const [sel, valor] of [[selA, previoA], [selB, previoB]] as [HTMLSelectElement, number][]) {
    sel.replaceChildren(...anios.map((x) => {
      const o = crear("option", "", String(x));
      o.value = String(x);
      return o;
    }));
    sel.value = String(anios.includes(valor) ? valor : anios[0]);
  }
  dibujarComparacionActual();

  graficoPartes(
    $("[data-historial-anios]"),
    a.anios.map((x) => ({ nombre: String(x.anio), valor: x.ventas, detalle: `${formatearPrecio(x.ventas)} · ${pedidosTxt(x.pedidos)} · promedio ${formatearPrecio(x.ticket)}` })),
    "lista",
    formatearPrecio,
    "Todavía no hay ventas registradas."
  );
}

function dibujarComparacionActual() {
  if (!anualActual) return;
  const anioA = Number($<HTMLSelectElement>("[data-anio-a]").value);
  const anioB = Number($<HTMLSelectElement>("[data-anio-b]").value);
  const a = ventasDelAnio(anualActual.meses, anioA);
  const b = ventasDelAnio(anualActual.meses, anioB);
  $("[data-leyenda-a]").textContent = String(anioA);
  $("[data-leyenda-b]").textContent = String(anioB);
  const lienzo = $("[data-comparacion-svg]") as unknown as SVGSVGElement;
  const enCurso = { anio: anualActual.anio, mes: Number(anualActual.hoy.slice(5, 7)) };
  dibujarAdaptable("anios", () => !lienzo.closest("[hidden]") && graficoComparacion(lienzo, $("[data-comparacion-tooltip]"), anioA, a, anioB, b, tipos.anios, formatearPrecio, enCurso));
  $("[data-th-a]").textContent = String(anioA);
  $("[data-th-b]").textContent = String(anioB);
  $("[data-tabla-comparacion]").replaceChildren(
    ...NOMBRES_MES.map((m, i) => {
      const curso = i === enCurso.mes - 1 && (anioA === enCurso.anio || anioB === enCurso.anio);
      const v = curso ? null : variacion(a[i].ventas, b[i].ventas);
      const tr = crear("tr");
      tr.append(crear("td", "", curso ? `${m} (en curso)` : m), crear("td", "", formatearPrecio(a[i].ventas)), crear("td", "", formatearPrecio(b[i].ventas)), crear("td", "", v === null ? "—" : `${v > 0 ? "+" : ""}${v}%`));
      return tr;
    })
  );
}
for (const sel of ["[data-anio-a]", "[data-anio-b]"]) $(sel).addEventListener("change", dibujarComparacionActual);

$("[data-resumen-recargar]").addEventListener("click", cargarResumen);
$("[data-ir-pedidos]").addEventListener("click", () => abrirPestana("pedidos"));

// ─────────────────────────── mensajes ───────────────────────────

interface MensajePanel {
  clave: string;
  nombre: string;
  email: string;
  telefono: string;
  motivo: string;
  texto: string;
  fecha: string;
  atendido: string | null;
  sinCorreo: boolean;
}

function pintarBurbujaMensajes(pendientes: number) {
  const b = $("[data-mensajes-pendientes]");
  b.textContent = pendientes > 99 ? "99+" : String(pendientes);
  b.hidden = pendientes === 0;
  b.title = `${pendientes} sin responder`;
}

/** solo = true: solo actualiza la burbuja de la pestaña (al entrar al panel). */
async function cargarMensajes(solo = false) {
  const r = await obtener<{ total: number; pendientes: number; hayMas: boolean; mensajes: MensajePanel[] }>(`${API}/mensajes`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    if (!solo) avisar(r.datos.message || "No se pudieron cargar los mensajes.");
    return;
  }
  pintarBurbujaMensajes(r.datos.pendientes);
  if (solo) return;
  const todos = $<HTMLInputElement>("[data-mensajes-todos]").checked;
  const lista = todos ? r.datos.mensajes : r.datos.mensajes.filter((m) => !m.atendido);
  $("[data-resumen-mensajes]").textContent = r.datos.mensajes.length
    ? `${r.datos.pendientes} sin responder · ${r.datos.mensajes.length} en total` +
      (!todos && !lista.length ? ". Estás al día." : "") +
      (r.datos.hayMas ? " (se muestran los más recientes)" : "")
    : "Todavía no te han escrito desde la página.";
  const fecha = (iso: string) => new Date(iso).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });
  $("[data-lista-mensajes]").replaceChildren(
    ...lista.map((m) => {
      const li = crear("li", m.atendido ? "pa-pedido pa-mensaje pa-mensaje--respondido" : "pa-pedido pa-mensaje");
      const cabeza = crear("div", "pa-pedido__cabeza");
      const izquierda = crear("div");
      izquierda.append(crear("strong", "", m.nombre), document.createTextNode(" "), crear("span", "pa-etiqueta pa-etiqueta--acento", m.motivo));
      if (m.atendido) izquierda.append(document.createTextNode(" "), crear("span", "pa-etiqueta pa-etiqueta--ok", "Respondido"));
      if (m.sinCorreo) izquierda.append(document.createTextNode(" "), crear("span", "pa-etiqueta pa-etiqueta--alerta", "No llegó por correo"));
      cabeza.append(izquierda, crear("span", "pa-tenue pa-chico", fecha(m.fecha)));
      const contacto = crear("p", "pa-pedido__dato");
      if (m.email) {
        const correo = crear("a", "", m.email);
        correo.href = `mailto:${m.email}`;
        contacto.append(correo);
      } else contacto.append(crear("span", "pa-tenue", "Sin correo"));
      if (m.telefono) contacto.append(document.createTextNode(` · ${m.telefono}`));
      li.append(cabeza, contacto, crear("p", "pa-mensaje__texto", m.texto));

      const botones = crear("div", "pa-mensaje__botones");
      // Sin correo (formulario de Contacto), se responde por WhatsApp al teléfono que dejó.
      const digitos = String(m.telefono || "").replace(/\D/g, "");
      const enlaceWa = `https://wa.me/${digitos.length === 9 ? "56" + digitos : digitos}`;
      const responder = m.email
        ? crear("a", "pa-boton pa-boton--chico", "Responder por correo")
        : crear("a", "pa-boton pa-boton--chico", "Responder por WhatsApp");
      responder.href = m.email
        ? `mailto:${m.email}?subject=${encodeURIComponent("Re: tu mensaje")}`
        : enlaceWa;
      if (!m.email) { responder.target = "_blank"; responder.rel = "noopener"; }
      const marcar = crear("button", "pa-boton pa-boton--suave pa-boton--chico", m.atendido ? "Volver a pendiente" : "Marcar como respondido");
      marcar.type = "button";
      marcar.addEventListener("click", async () => {
        marcar.disabled = true;
        const r2 = await enviar(`${API}/mensajes`, { accion: "marcar", clave: m.clave, atendido: !m.atendido });
        if (siSeCerro(r2.status)) return;
        if (!r2.ok) {
          marcar.disabled = false;
          return avisar(r2.datos.message || "No se pudo actualizar.");
        }
        await cargarMensajes();
      });
      const borrar = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Borrar");
      borrar.type = "button";
      borrar.addEventListener("click", async () => {
        if (!confirm(`¿Borrar el mensaje de ${m.nombre}? No se puede deshacer.`)) return;
        borrar.disabled = true;
        const r2 = await enviar(`${API}/mensajes`, { accion: "eliminar", clave: m.clave });
        if (siSeCerro(r2.status)) return;
        if (!r2.ok) {
          borrar.disabled = false;
          return avisar(r2.datos.message || "No se pudo borrar.");
        }
        avisar("Mensaje borrado.");
        await cargarMensajes();
      });
      botones.append(responder);
      // QR para abrir el chat en el celular sin usar WhatsApp Web en el PC (v0.50.4).
      // Se dibuja acá mismo (qr.ts): nada sale a un servicio externo.
      let qr: HTMLElement | null = null;
      if (digitos.length >= 8 && digitos.length <= 15) {
        const verQr = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "QR para el celular");
        verQr.type = "button";
        verQr.setAttribute("aria-expanded", "false");
        verQr.addEventListener("click", () => {
          if (qr) {
            qr.hidden = !qr.hidden;
          } else {
            const svg = qrComoSvg(enlaceWa, `WhatsApp de ${m.nombre}`);
            if (!svg) return avisar("No se pudo generar el código.");
            qr = crear("figure", "pa-mensaje__qr");
            const img = document.createElement("img");
            img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
            img.alt = `Código QR para escribirle a ${m.nombre} por WhatsApp`;
            img.width = 180;
            img.height = 180;
            qr.append(img, crear("figcaption", "pa-tenue", "Apúntalo con la cámara del celular: se abre WhatsApp en el chat con este cliente."));
            li.append(qr);
          }
          verQr.setAttribute("aria-expanded", String(!qr.hidden));
          verQr.textContent = qr.hidden ? "QR para el celular" : "Ocultar QR";
        });
        botones.append(verQr);
      }
      botones.append(marcar, borrar);
      li.append(botones);
      return li;
    })
  );
}
$("[data-mensajes-todos]").addEventListener("change", () => cargarMensajes());

// ─────────────────────────── reseñas (v0.45) ───────────────────────────

interface ResenaPanel {
  clave: string;
  producto: string;
  productoNombre: string;
  orden: string;
  nombre: string;
  estrellas: number;
  texto: string;
  variante: string;
  fecha: string;
  estado: "pendiente" | "aprobada" | "rechazada";
  respuesta: string;
}

function pintarBurbujaResenas(pendientes: number) {
  const b = $("[data-resenas-pendientes]");
  b.textContent = pendientes > 99 ? "99+" : String(pendientes);
  b.hidden = pendientes === 0;
  b.title = `${pendientes} por revisar`;
}

/** Reseñas de servicio (v0.51): la misma pestaña, con otra ruta y otra lista. */
const RESENAS_SERVICIO = raiz.querySelector<HTMLElement>('[data-vista="resenas"]')?.dataset.resenasModo === "servicio";
const RUTA_RESENAS = RESENAS_SERVICIO ? "resenas-servicio" : "resenas";

async function accionResena(cuerpo: Record<string, unknown>, boton: HTMLButtonElement, aviso: string) {
  boton.disabled = true;
  const r = await enviar(`${API}/${RUTA_RESENAS}`, cuerpo);
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    boton.disabled = false;
    const errores = (r.datos as { errores?: Record<string, string> }).errores;
    return avisar((errores && Object.values(errores)[0]) || r.datos.message || "No se pudo guardar.");
  }
  avisar(aviso);
  await cargarResenas();
}

/** solo = true: solo actualiza la burbuja de la pestaña (al entrar al panel). */
async function cargarResenas(solo = false) {
  if (RESENAS_SERVICIO) return cargarResenasServicio(solo);
  const r = await obtener<{ pendientes: number; total: number; resenas: ResenaPanel[] }>(`${API}/resenas`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    if (!solo) avisar(r.datos.message || "No se pudieron cargar las reseñas.");
    return;
  }
  pintarBurbujaResenas(r.datos.pendientes);
  if (solo) return;
  const todas = $<HTMLInputElement>("[data-resenas-todas]").checked;
  const lista = todas ? r.datos.resenas : r.datos.resenas.filter((x) => x.estado === "pendiente");
  $("[data-resumen-resenas]").textContent = r.datos.total
    ? `${r.datos.pendientes} por revisar · ${r.datos.total} en total` + (!todas && !lista.length ? ". Estás al día." : "")
    : "Todavía no hay reseñas. Llegan cuando marcas pedidos como enviados y los compradores opinan.";
  const fecha = (iso: string) => new Date(iso).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });
  const etiqueta = { pendiente: ["Por revisar", "pa-etiqueta--alerta"], aprobada: ["Publicada", "pa-etiqueta--ok"], rechazada: ["Rechazada", ""] } as const;
  $("[data-lista-resenas]").replaceChildren(
    ...lista.map((x) => {
      const li = crear("li", "pa-pedido pa-mensaje");
      const cabeza = crear("div", "pa-pedido__cabeza");
      const izq = crear("div");
      const [texto, clase] = etiqueta[x.estado];
      izq.append(
        crear("strong", "", x.productoNombre),
        document.createTextNode(" "),
        crear("span", "pa-resena__estrellas", "★".repeat(x.estrellas) + "☆".repeat(5 - x.estrellas)),
        document.createTextNode(" "),
        crear("span", `pa-etiqueta ${clase}`, texto)
      );
      cabeza.append(izq, crear("span", "pa-tenue pa-chico", fecha(x.fecha)));
      li.append(cabeza, crear("p", "pa-pedido__dato", `${x.nombre}${x.variante ? ` · compró ${x.variante}` : ""} · pedido ${x.orden}`), crear("p", "pa-mensaje__texto", x.texto));
      if (x.respuesta) li.append(crear("p", "pa-pedido__dato", `Tu respuesta: ${x.respuesta}`));

      const botones = crear("div", "pa-mensaje__botones");
      const boton = (t: string, suave = true) => {
        const b = crear("button", suave ? "pa-boton pa-boton--suave pa-boton--chico" : "pa-boton pa-boton--chico", t);
        b.type = "button";
        return b;
      };
      if (x.estado !== "aprobada") {
        const aprobar = boton("Aprobar y publicar", false);
        aprobar.dataset.guia = "aprobar-resena";
        aprobar.addEventListener("click", () => void accionResena({ accion: "aprobar", clave: x.clave }, aprobar, "Reseña publicada."));
        botones.append(aprobar);
      }
      if (x.estado === "pendiente") {
        const rechazar = boton("Rechazar");
        rechazar.addEventListener("click", () => void accionResena({ accion: "rechazar", clave: x.clave }, rechazar, "Reseña rechazada: no se publica."));
        botones.append(rechazar);
      }
      if (x.estado === "aprobada") {
        const ocultar = boton("Despublicar");
        ocultar.addEventListener("click", () => void accionResena({ accion: "rechazar", clave: x.clave }, ocultar, "Reseña despublicada."));
        botones.append(ocultar);
      }
      const responder = boton(x.respuesta ? "Cambiar respuesta" : "Responder");
      responder.dataset.guia = "responder-resena";
      responder.addEventListener("click", () => {
        const caja = li.querySelector<HTMLElement>(".pa-resena__responder");
        if (caja) return caja.querySelector("textarea")?.focus();
        const form = crear("div", "pa-resena__responder");
        const area = crear("textarea");
        area.rows = 3;
        area.maxLength = 1000;
        area.value = x.respuesta;
        area.setAttribute("aria-label", `Respuesta a ${x.nombre}`);
        area.placeholder = "Tu respuesta se publica bajo la reseña (vacío = sin respuesta).";
        const guardar = boton("Guardar respuesta", false);
        guardar.addEventListener("click", () => void accionResena({ accion: "responder", clave: x.clave, texto: area.value }, guardar, area.value.trim() ? "Respuesta guardada." : "Respuesta quitada."));
        form.append(area, guardar);
        li.append(form);
        area.focus();
      });
      botones.append(responder);
      const eliminar = boton("Eliminar");
      eliminar.dataset.guia = "eliminar-resena";
      eliminar.addEventListener("click", () => {
        if (!confirm(`¿Eliminar la reseña de ${x.nombre}? Desaparece de la tienda y no se puede deshacer.`)) return;
        void accionResena({ accion: "eliminar", clave: x.clave }, eliminar, "Reseña eliminada.");
      });
      botones.append(eliminar);
      li.append(botones);
      return li;
    })
  );
}
$("[data-resenas-todas]").addEventListener("change", () => cargarResenas());

// ─────────────────────── reseñas de servicio (v0.51) ───────────────────────

interface ResenaServicioPanel {
  id: string;
  nombre: string;
  negocio: string;
  estrellas: number;
  texto: string;
  proyecto: string;
  correo: string;
  fecha: string;
  estado: "pendiente" | "aprobada" | "rechazada";
  respuesta: string;
}
interface EsperandoPanel {
  id: string;
  cliente: string;
  correo: string;
  proyecto: string;
  fecha: string;
  enlace: string;
}

function botonChico(texto: string, suave = true): HTMLButtonElement {
  const b = crear("button", suave ? "pa-boton pa-boton--suave pa-boton--chico" : "pa-boton pa-boton--chico", texto);
  b.type = "button";
  return b;
}

async function copiarTexto(texto: string, campo?: HTMLInputElement) {
  try {
    await navigator.clipboard.writeText(texto);
    avisar("Enlace copiado. Pégalo en WhatsApp o en un correo.");
  } catch {
    campo?.select();
    avisar("Selecciónalo y cópialo con Ctrl+C (o mantén presionado en el celular).");
  }
}

async function cargarResenasServicio(solo = false) {
  const r = await obtener<{ pendientes: number; total: number; resenas: ResenaServicioPanel[]; esperando: EsperandoPanel[] }>(`${API}/resenas-servicio`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    if (!solo) avisar(r.datos.message || "No se pudieron cargar las reseñas.");
    return;
  }
  pintarBurbujaResenas(r.datos.pendientes);
  if (solo) return;
  const todas = $<HTMLInputElement>("[data-resenas-todas]").checked;
  const lista = todas ? r.datos.resenas : r.datos.resenas.filter((x) => x.estado === "pendiente");
  $("[data-resumen-resenas]").textContent = r.datos.total
    ? `${r.datos.pendientes} por revisar · ${r.datos.total} en total` + (!todas && !lista.length ? ". Estás al día." : "")
    : "Todavía no hay reseñas. Pídele una a tu próximo cliente con el cuadro de arriba.";
  const fecha = (iso: string) => new Date(iso).toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" });
  const etiqueta = { pendiente: ["Por revisar", "pa-etiqueta--alerta"], aprobada: ["Publicada", "pa-etiqueta--ok"], rechazada: ["Rechazada", ""] } as const;
  $("[data-lista-resenas]").replaceChildren(
    ...lista.map((x) => {
      const li = crear("li", "pa-pedido pa-mensaje");
      const cabeza = crear("div", "pa-pedido__cabeza");
      const izq = crear("div");
      const [texto, clase] = etiqueta[x.estado];
      izq.append(
        crear("strong", "", x.nombre),
        document.createTextNode(x.negocio ? ` · ${x.negocio} ` : " "),
        crear("span", "pa-resena__estrellas", "★".repeat(x.estrellas) + "☆".repeat(5 - x.estrellas)),
        document.createTextNode(" "),
        crear("span", `pa-etiqueta ${clase}`, texto)
      );
      cabeza.append(izq, crear("span", "pa-tenue pa-chico", fecha(x.fecha)));
      const datos = [x.proyecto && `Proyecto: ${x.proyecto}`, x.correo && `${x.correo} (no se publica)`].filter(Boolean).join(" · ");
      li.append(cabeza, crear("p", "pa-mensaje__texto", x.texto));
      if (datos) li.append(crear("p", "pa-pedido__dato", datos));
      if (x.respuesta) li.append(crear("p", "pa-pedido__dato", `Tu respuesta: ${x.respuesta}`));

      const botones = crear("div", "pa-mensaje__botones");
      if (x.estado !== "aprobada") {
        const aprobar = botonChico("Aprobar y publicar", false);
        aprobar.addEventListener("click", () => void accionResena({ accion: "aprobar", id: x.id }, aprobar, "Reseña publicada."));
        botones.append(aprobar);
      }
      if (x.estado === "pendiente") {
        const rechazar = botonChico("Rechazar");
        rechazar.addEventListener("click", () => void accionResena({ accion: "rechazar", id: x.id }, rechazar, "Reseña rechazada: no se publica."));
        botones.append(rechazar);
      }
      if (x.estado === "aprobada") {
        const ocultar = botonChico("Despublicar");
        ocultar.addEventListener("click", () => void accionResena({ accion: "rechazar", id: x.id }, ocultar, "Reseña despublicada."));
        botones.append(ocultar);
      }
      const responder = botonChico(x.respuesta ? "Cambiar respuesta" : "Responder");
      responder.addEventListener("click", () => {
        // v0.55.1: el cuadro de Editar usa el mismo estilo; no confundirlo con el de responder.
        const caja = li.querySelector<HTMLElement>(".pa-resena__responder:not(.pa-resena__editar)");
        if (caja) return caja.querySelector("textarea")?.focus();
        const form = crear("div", "pa-resena__responder");
        const area = crear("textarea");
        area.rows = 3;
        area.maxLength = 1000;
        area.value = x.respuesta;
        area.setAttribute("aria-label", `Respuesta a ${x.nombre}`);
        area.placeholder = "Tu respuesta se publica bajo la reseña (vacío = sin respuesta).";
        const guardar = botonChico("Guardar respuesta", false);
        guardar.addEventListener("click", () => void accionResena({ accion: "responder", id: x.id, texto: area.value }, guardar, area.value.trim() ? "Respuesta guardada." : "Respuesta quitada."));
        form.append(area, guardar);
        li.append(form);
        area.focus();
      });
      botones.append(responder);
      // v0.55: corregir faltas o completar el negocio sin volver a molestar al cliente.
      const editar = botonChico("Editar");
      editar.addEventListener("click", () => {
        const caja = li.querySelector<HTMLElement>(".pa-resena__editar");
        if (caja) return caja.querySelector("input")?.focus();
        const form = crear("div", "pa-resena__responder pa-resena__editar");
        const campo = (etiqueta: string, valor: string, max: number) => {
          const l = crear("label", "pa-campo", etiqueta);
          const i = crear("input");
          i.value = valor;
          i.maxLength = max;
          l.append(i);
          return { l, i };
        };
        const nombre = campo("Nombre que se publica", x.nombre, 40);
        const negocio = campo("Negocio (opcional)", x.negocio, 80);
        const area = crear("textarea");
        area.rows = 5;
        area.maxLength = 1000;
        area.value = x.texto;
        area.setAttribute("aria-label", `Texto de la reseña de ${x.nombre}`);
        const nota = crear("p", "pa-tenue pa-chico", "Corrige faltas o completa el negocio. Las estrellas no se cambian.");
        const guardar = botonChico("Guardar cambios", false);
        guardar.addEventListener("click", () =>
          void accionResena({ accion: "editar", id: x.id, nombre: nombre.i.value, negocio: negocio.i.value, texto: area.value }, guardar, "Reseña corregida.")
        );
        form.append(nombre.l, negocio.l, area, nota, guardar);
        li.append(form);
        nombre.i.focus();
      });
      botones.append(editar);
      const eliminar = botonChico("Eliminar");
      eliminar.addEventListener("click", () => {
        if (!confirm(`¿Eliminar la reseña de ${x.nombre}? Se borra todo (también su enlace) y no se puede deshacer.`)) return;
        void accionResena({ accion: "eliminar", id: x.id }, eliminar, "Reseña eliminada.");
      });
      botones.append(eliminar);
      li.append(botones);
      return li;
    })
  );

  // Enlaces enviados que todavía no tienen reseña.
  $("[data-rs-esperando-bloque]").hidden = !r.datos.esperando.length;
  $("[data-rs-esperando]").replaceChildren(
    ...r.datos.esperando.map((x) => {
      const li = crear("li", "pa-fila pa-fila--correo");
      const info = crear("div");
      info.append(
        crear("div", "pa-fila__nombre", x.cliente),
        crear("div", "pa-fila__datos", [x.proyecto, x.correo || "sin correo", `enlace creado el ${new Date(x.fecha).toLocaleDateString("es-CL")}`].filter(Boolean).join(" · "))
      );
      const botones = crear("div", "pa-fila__botones");
      const copiar = botonChico("Copiar enlace");
      copiar.addEventListener("click", () => void copiarTexto(x.enlace));
      const borrar = botonChico("Borrar");
      borrar.addEventListener("click", () => {
        if (!confirm(`¿Borrar el enlace de ${x.cliente}? Deja de servir.`)) return;
        void accionResena({ accion: "borrar-invitacion", id: x.id }, borrar, "Enlace borrado.");
      });
      botones.append(copiar, borrar);
      li.append(info, botones);
      return li;
    })
  );
}

if (RESENAS_SERVICIO) {
  const form = $<HTMLFormElement>('[data-form="pedir-resena"]');
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const boton = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const dato = (n: string) => (form.elements.namedItem(n) as HTMLInputElement).value;
    boton.disabled = true;
    const r = await enviar(`${API}/resenas-servicio`, { accion: "invitar", cliente: dato("cliente"), correo: dato("correo"), proyecto: dato("proyecto") });
    boton.disabled = false;
    if (siSeCerro(r.status)) return;
    if (!r.ok) {
      const errores = Object.values((r.datos.errores ?? {}) as Record<string, string>);
      return avisar(errores[0] || r.datos.message || "No se pudo crear el enlace.");
    }
    const avisos: Record<string, string> = {
      enviado: "Listo: le enviamos el enlace por correo. También puedes copiarlo y mandarlo por WhatsApp.",
      simulado: "Enlace creado. El correo no salió (falta configurar el envío): cópialo y mándaselo por WhatsApp.",
      "sin-correo": "Enlace creado. Cópialo y mándaselo por WhatsApp.",
      fallo: "Enlace creado, pero el correo no salió. Cópialo y mándaselo por WhatsApp.",
    };
    form.reset(); // antes de poner el enlace: reset también vaciaría su casilla
    $("[data-rs-enlace-aviso]").textContent = avisos[String(r.datos.correo)] ?? avisos["sin-correo"];
    $<HTMLInputElement>("[data-rs-enlace-texto]").value = String(r.datos.enlace ?? "");
    $("[data-rs-enlace]").hidden = false;
    await cargarResenasServicio();
  });
  $("[data-rs-enlace-copiar]").addEventListener("click", () => {
    const campo = $<HTMLInputElement>("[data-rs-enlace-texto]");
    void copiarTexto(campo.value, campo);
  });
}


// ─────────────────────────── suscriptores ───────────────────────────

interface FilaSuscriptor {
  email: string;
  confirmado: string;
}
let suscriptores: FilaSuscriptor[] = [];
const MAXIMO_FILAS_SUSCRIPTORES = 100;

async function cargarSuscriptores() {
  const r = await obtener<{ total: number; lista?: FilaSuscriptor[] }>(`${API}/suscriptores`);
  if (siSeCerro(r.status)) return;
  $("[data-total-suscriptores]").textContent = r.ok ? String(r.datos.total) : "—";
  suscriptores = r.ok && Array.isArray(r.datos.lista) ? r.datos.lista : [];
  pintarSuscriptores();
  if (!$("[data-boletines]").hidden) await cargarBoletines();
}

function pintarSuscriptores() {
  const buscar = $<HTMLInputElement>("[data-buscar-suscriptor]").value.trim().toLowerCase();
  const filtrados = buscar ? suscriptores.filter((s) => s.email.includes(buscar)) : suscriptores;
  const visibles = filtrados.slice(0, MAXIMO_FILAS_SUSCRIPTORES);
  const lista = $("[data-lista-suscriptores]");
  lista.replaceChildren(
    ...visibles.map((s) => {
      const li = crear("li", "pa-fila pa-fila--correo");
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", s.email));
      const fecha = s.confirmado ? new Date(s.confirmado) : null;
      if (fecha && !Number.isNaN(fecha.getTime())) {
        info.append(crear("div", "pa-fila__datos", `Desde el ${fecha.toLocaleDateString("es-CL")}`));
      }
      const quitar = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Quitar");
      quitar.type = "button";
      quitar.addEventListener("click", () => quitarSuscriptor(s.email));
      const botones = crear("div", "pa-fila__botones");
      botones.append(quitar);
      li.append(info, botones);
      return li;
    })
  );
  const nota = $("[data-nota-suscriptores]");
  if (!suscriptores.length) nota.textContent = "Todavía no hay suscriptores confirmados.";
  else if (!filtrados.length) nota.textContent = "Ningún correo coincide con la búsqueda.";
  else if (filtrados.length > visibles.length) nota.textContent = `Se muestran ${visibles.length} de ${filtrados.length}. Escribe en el buscador para encontrar uno.`;
  else nota.textContent = "";
  nota.hidden = !nota.textContent;
}
$("[data-buscar-suscriptor]").addEventListener("input", pintarSuscriptores);

async function quitarSuscriptor(email: string) {
  if (!confirm(`¿Quitar a ${email} de la lista? Ya no le llegarán tus correos.`)) return;
  const r = await enviar(`${API}/suscriptores`, { accion: "quitar", email });
  if (siSeCerro(r.status)) return;
  if (!r.ok && r.status !== 404) return avisar(r.datos.message || "No se pudo quitar.");
  avisar(`${email} ya no está en la lista.`);
  await cargarSuscriptores();
}
$("[data-descargar-csv]").addEventListener("click", async () => {
  const res = await fetch(`${API}/suscriptores?formato=csv`, { credentials: "same-origin" });
  if (siSeCerro(res.status)) return;
  if (!res.ok) return avisar("No se pudo descargar la lista.");
  const url = URL.createObjectURL(await res.blob());
  const a = crear("a");
  a.href = url;
  a.download = `suscriptores-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// ─────────────────────────── boletines ───────────────────────────

interface BoletinPanel {
  id: string;
  asunto: string;
  titulo: string;
  texto: string;
  imagen?: string;
  boton?: { texto: string; enlace: string };
  estado: "borrador" | "enviando" | "enviado";
  creado: string;
  enviado?: string;
  enviados: number;
}
interface CupoBoletin {
  porDia: number;
  hoy: number;
  quedan: number;
  limitePlan: number | null;
  reinicio: string;
}
interface DatosBoletines {
  boletines: BoletinPanel[];
  suscriptores: number;
  correoPrueba: string | null;
  correoConectado: boolean;
  cupo: CupoBoletin;
}
let datosBoletines: DatosBoletines | null = null;

const fechaCorta = (iso?: string) => {
  const f = iso ? new Date(iso) : null;
  return f && !Number.isNaN(f.getTime()) ? f.toLocaleDateString("es-CL") : "";
};

async function cargarBoletines() {
  const r = await obtener<DatosBoletines>(`${API}/boletines`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    datosBoletines = null;
    $("[data-lista-boletines]").replaceChildren();
    const aviso = $("[data-boletin-aviso]");
    aviso.textContent = r.datos.message || "No se pudieron cargar los boletines.";
    aviso.hidden = false;
    return;
  }
  datosBoletines = r.datos;
  pintarBoletines();
}

function pintarCupo(c: CupoBoletin) {
  $("[data-cupo-hoy]").textContent =
    c.quedan === 0
      ? `Hoy ya se enviaron los ${c.porDia} correos de boletín. Se reinicia a las ${c.reinicio}.`
      : `Hoy: ${c.hoy} de ${c.porDia} correos de boletín usados. Se reinicia a las ${c.reinicio}.`;
  const barra = $("[data-cupo-barra]");
  barra.style.setProperty("width", `${Math.min(100, Math.round((c.hoy / Math.max(1, c.porDia)) * 100))}%`);
  barra.classList.toggle("pa-barra--lleno", c.quedan === 0);
  const campo = $<HTMLInputElement>('[data-form="cupo"] input[name="porDia"]');
  if (document.activeElement !== campo) campo.value = String(c.porDia);
  const ayuda = $("[data-cupo-ayuda]");
  if (c.limitePlan === null) {
    ayuda.textContent = "Tu plan de correos no tiene tope diario. Este número solo ordena los envíos.";
  } else {
    const libres = c.limitePlan - c.porDia;
    ayuda.textContent =
      `Tu plan de correos permite ${c.limitePlan} al día en total, contando las confirmaciones de suscripción y los correos de compra. ` +
      (libres >= 15
        ? `Con ${c.porDia} para boletines quedan ${libres} libres para esos correos.`
        : `Ojo: con ${c.porDia} para boletines quedan solo ${Math.max(0, libres)} para compras y confirmaciones. Recomendamos dejar al menos 15 libres.`);
  }
}

$<HTMLFormElement>('[data-form="cupo"]').addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  const n = Number(new FormData(f).get("porDia"));
  errorDe(f.parentElement!);
  if (!Number.isInteger(n) || n < 1 || n > 1000) return errorDe(f.parentElement!, "Escribe un número entero entre 1 y 1000.");
  await conBoton(f, async () => {
    const r = await enviar<{ cupo: CupoBoletin }>(`${API}/boletines`, { accion: "ajustes", porDia: n });
    if (siSeCerro(r.status)) return;
    if (!r.ok) return errorDe(f.parentElement!, r.datos.message || "No se pudo guardar.");
    if (datosBoletines) datosBoletines.cupo = r.datos.cupo;
    pintarBoletines();
    avisar(`Listo: hasta ${n} correos de boletín por día.`);
  });
});

function pintarBoletines() {
  const d = datosBoletines;
  if (!d) return;
  pintarCupo(d.cupo);
  const aviso = $("[data-boletin-aviso]");
  aviso.textContent = !d.correoConectado
    ? "El correo del sitio no está conectado: se pueden escribir borradores, pero todavía no enviarlos."
    : !d.correoPrueba
      ? "Falta el correo de avisos (ADMIN_NOTIFY_EMAIL): sin él no se pueden enviar pruebas."
      : "";
  aviso.hidden = !aviso.textContent;

  const lista = $("[data-lista-boletines]");
  lista.replaceChildren(
    ...d.boletines.map((b) => {
      const li = crear("li", "pa-fila pa-fila--correo pa-fila--boletin");
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", b.asunto));
      const datos = crear("div", "pa-fila__datos");
      if (b.estado === "borrador") datos.append(crear("span", "pa-etiqueta", "Borrador"), crear("span", "", `Creado el ${fechaCorta(b.creado)}`));
      else if (b.estado === "enviando") datos.append(crear("span", "pa-etiqueta pa-etiqueta--alerta", "Envío a medias"), crear("span", "", `Llegó a ${b.enviados} de ${d.suscriptores}`));
      else datos.append(crear("span", "pa-etiqueta pa-etiqueta--ok", "Enviado"), crear("span", "", `El ${fechaCorta(b.enviado)} a ${b.enviados} ${b.enviados === 1 ? "persona" : "personas"}`));
      info.append(datos);

      const botones = crear("div", "pa-fila__botones");
      const boton = (texto: string, accion: () => void, principal = false) => {
        const x = crear("button", `pa-boton pa-boton--chico${principal ? "" : " pa-boton--suave"}`, texto);
        x.type = "button";
        x.addEventListener("click", accion);
        botones.append(x);
        return x;
      };
      if (b.estado === "borrador") boton("Editar", () => abrirEditorBoletin(b));
      if (b.estado !== "enviado") {
        const prueba = boton("Enviarme una prueba", () => probarBoletin(b, prueba));
        prueba.disabled = !d.correoConectado || !d.correoPrueba;
        const enviarB = boton(b.estado === "enviando" ? "Seguir enviando" : `Enviar a ${d.suscriptores}`, () => enviarBoletinA(b, enviarB), true);
        enviarB.disabled = !d.correoConectado || d.suscriptores === 0;
      }
      if (b.estado === "borrador") boton("Eliminar", () => eliminarBoletin(b));
      li.append(info, botones);
      return li;
    })
  );
  const nota = $("[data-nota-boletines]");
  nota.textContent = d.boletines.length ? "" : "Todavía no hay boletines. Presiona “Nuevo boletín” para escribir el primero.";
  if (d.boletines.length && d.suscriptores === 0) nota.textContent = "Todavía no hay suscriptores confirmados a quienes enviar.";
  nota.hidden = !nota.textContent;
}

async function probarBoletin(b: BoletinPanel, boton: HTMLButtonElement) {
  boton.disabled = true;
  const r = await enviar<{ para: string }>(`${API}/boletines`, { accion: "probar", id: b.id });
  boton.disabled = false;
  if (siSeCerro(r.status)) return;
  avisar(r.ok ? `Prueba enviada a ${r.datos.para}. Revisa también spam.` : r.datos.message || "No se pudo enviar la prueba.");
}

async function enviarBoletinA(b: BoletinPanel, boton: HTMLButtonElement) {
  const d = datosBoletines;
  if (!d) return;
  if (d.cupo.quedan === 0) return avisar(`Hoy ya se usaron los ${d.cupo.porDia} correos de boletín. Sigue después de las ${d.cupo.reinicio}.`);
  const faltan = Math.max(0, d.suscriptores - b.enviados);
  const hoy = Math.min(faltan, d.cupo.quedan);
  const partes = faltan > d.cupo.quedan ? ` Hoy saldrán ${hoy}; el resto, con “Seguir enviando” después de las ${d.cupo.reinicio}.` : "";
  const pregunta =
    b.estado === "enviando"
      ? `¿Seguir enviando “${b.asunto}”? Faltan cerca de ${faltan}.${partes}`
      : `¿Enviar “${b.asunto}” a ${d.suscriptores} ${d.suscriptores === 1 ? "suscriptor" : "suscriptores"}? Ya no se podrá cambiar.${partes}`;
  if (!confirm(pregunta)) return;
  boton.disabled = true;
  boton.textContent = "Enviando…";
  const r = await enviar<{ progreso: { enviados: number; pendientes: number; detenido?: string } }>(`${API}/boletines`, { accion: "enviar", id: b.id, confirmar: true });
  if (siSeCerro(r.status)) return;
  if (!r.ok) avisar(r.datos.message || "No se pudo enviar.");
  else {
    const p = r.datos.progreso;
    if (p.pendientes === 0) avisar(`¡Listo! El boletín llegó a ${p.enviados} ${p.enviados === 1 ? "persona" : "personas"}.`);
    else avisar(`${p.detenido ? p.detenido + " " : ""}Van ${p.enviados}; faltan ${p.pendientes}. Usa “Seguir enviando” después de las ${d.cupo.reinicio}.`);
  }
  await cargarBoletines();
}

async function eliminarBoletin(b: BoletinPanel) {
  if (!confirm(`¿Eliminar el borrador “${b.asunto}”?`)) return;
  const r = await enviar(`${API}/boletines`, { accion: "eliminar", id: b.id });
  if (siSeCerro(r.status)) return;
  avisar(r.ok ? "Borrador eliminado." : r.datos.message || "No se pudo eliminar.");
  await cargarBoletines();
}

const editorBoletin = () => $("[data-editor-boletin]") as HTMLDialogElement;
const formBoletin = () => $<HTMLFormElement>('[data-form="boletin"]');
let boletinEditando: BoletinPanel | null = null;
let imagenBoletin = "";
let fotoPendienteBoletin: File | null = null;
let vistaPreviaBoletin = "";

function pintarFotoBoletin() {
  const img = $<HTMLImageElement>("[data-boletin-foto]");
  const src = vistaPreviaBoletin || imagenBoletin;
  img.hidden = !src;
  if (src) img.src = src;
  else img.removeAttribute("src");
  $("[data-boletin-sin-foto]").hidden = !!src;
  $("[data-boletin-quitar-foto]").hidden = !src;
}

function limpiarErroresBoletin() {
  for (const e of $$("[data-error-boletin]", formBoletin())) e.textContent = "";
  $("[data-error-foto-boletin]").textContent = "";
  errorDe(formBoletin());
}

function abrirEditorBoletin(b: BoletinPanel | null) {
  boletinEditando = b;
  imagenBoletin = b?.imagen ?? "";
  fotoPendienteBoletin = null;
  if (vistaPreviaBoletin) URL.revokeObjectURL(vistaPreviaBoletin);
  vistaPreviaBoletin = "";
  const f = formBoletin();
  f.reset();
  limpiarErroresBoletin();
  const campo = (n: string) => f.elements.namedItem(n) as HTMLInputElement;
  campo("asunto").value = b?.asunto ?? "";
  campo("titulo").value = b?.titulo ?? "";
  (f.elements.namedItem("texto") as HTMLTextAreaElement).value = b?.texto ?? "";
  campo("botonTexto").value = b?.boton?.texto ?? "";
  campo("botonEnlace").value = b?.boton?.enlace ?? "";
  $("#pa-titulo-boletin").textContent = b ? "Editar boletín" : "Nuevo boletín";
  pintarFotoBoletin();
  editorBoletin().showModal();
  campo("asunto").focus();
}
$("[data-nuevo-boletin]").addEventListener("click", () => abrirEditorBoletin(null));
// El aviso de un campo se borra apenas se corrige.
formBoletin().addEventListener("input", (e) => {
  const campo = (e.target as HTMLInputElement).name;
  const clave = campo === "botonTexto" ? "boton.texto" : campo === "botonEnlace" ? "boton.enlace" : campo;
  const aviso = formBoletin().querySelector<HTMLElement>(`[data-error-boletin="${clave}"]`);
  if (aviso) aviso.textContent = "";
});
$("[data-cerrar-boletin]").addEventListener("click", () => editorBoletin().close());
$("[data-boletin-quitar-foto]").addEventListener("click", () => {
  imagenBoletin = "";
  fotoPendienteBoletin = null;
  if (vistaPreviaBoletin) URL.revokeObjectURL(vistaPreviaBoletin);
  vistaPreviaBoletin = "";
  pintarFotoBoletin();
});
$<HTMLInputElement>("[data-boletin-archivo]").addEventListener("change", async (e) => {
  const input = e.currentTarget as HTMLInputElement;
  const archivo = input.files?.[0];
  input.value = "";
  const error = $("[data-error-foto-boletin]");
  error.textContent = "";
  if (!archivo) return;
  try {
    error.textContent = "Preparando la foto…";
    // 1200 px de ancho basta para un correo; JPG porque WebP no se ve en todos los programas.
    fotoPendienteBoletin = await reducirFoto(archivo, 1200, 500 * 1024, "libre", "jpeg");
    error.textContent = "";
    if (vistaPreviaBoletin) URL.revokeObjectURL(vistaPreviaBoletin);
    vistaPreviaBoletin = URL.createObjectURL(fotoPendienteBoletin);
    pintarFotoBoletin();
  } catch (err) {
    fotoPendienteBoletin = null;
    error.textContent = err instanceof Error ? err.message : "No pudimos usar esa foto.";
  }
});

formBoletin().addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget as HTMLFormElement;
  const datos = new FormData(f);
  const t = (n: string) => String(datos.get(n) || "").trim();
  limpiarErroresBoletin();
  await conBoton(f, async () => {
    if (fotoPendienteBoletin) {
      $("[data-error-foto-boletin]").textContent = "Subiendo la foto…";
      const subida = await subirFotoBoletin(fotoPendienteBoletin);
      if (siSeCerro(subida.status)) return;
      if (!subida.ok) {
        $("[data-error-foto-boletin]").textContent = subida.datos.message || "No se pudo subir la foto.";
        return;
      }
      $("[data-error-foto-boletin]").textContent = "";
      imagenBoletin = subida.datos.imagen;
      fotoPendienteBoletin = null;
      if (vistaPreviaBoletin) URL.revokeObjectURL(vistaPreviaBoletin);
      vistaPreviaBoletin = "";
    }
    const r = await enviar<{ errores?: Record<string, string> }>(`${API}/boletines`, {
      accion: "guardar",
      id: boletinEditando?.id,
      asunto: t("asunto"),
      titulo: t("titulo"),
      texto: String(datos.get("texto") || ""),
      imagen: imagenBoletin || undefined,
      boton: { texto: t("botonTexto"), enlace: t("botonEnlace") },
    });
    if (siSeCerro(r.status)) return;
    if (r.ok) {
      editorBoletin().close();
      avisar("Borrador guardado. Ahora puedes enviarte una prueba.");
      await cargarBoletines();
      return;
    }
    let marcados = 0;
    for (const [clave, texto] of Object.entries(r.datos.errores ?? {})) {
      const lugar = clave === "imagen" ? $("[data-error-foto-boletin]") : f.querySelector<HTMLElement>(`[data-error-boletin="${clave}"]`);
      if (lugar) {
        lugar.textContent = texto;
        marcados++;
      }
    }
    if (!marcados) errorDe(f, r.datos.message || "No se pudo guardar.");
  });
});

// ─────────────────────────── seguridad ───────────────────────────

let usuarioActual = "";
let dobleFactorActivo = false;

interface FichaUsuario {
  usuario: string;
  creado: string;
  dueno: boolean;
  dobleFactor: boolean;
  invitadoPor?: string;
  puedeAnularPedidos?: boolean;
  abreTienda?: boolean;
  permisoTienda?: { desde: string; dadoPor?: string };
}
interface CodigoConstruccion { id: string; creado: string; vence: string; por: string }
interface EventoConstruccion {
  tipo: "codigo-creado" | "codigo-anulado" | "permiso-dado" | "permiso-quitado" | "tienda-cerrada" | "tienda-abierta";
  fecha: string;
  por: string;
  para?: string;
  vence?: string;
  codigoCreado?: string;
}
/** Día y hora completos: 24-10-2026, 23:30. */
const diaHora = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
};
interface InvitacionPendiente {
  id: string;
  creada: string;
  vence: string;
  por: string;
}

const fechaHora = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es-CL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};
const textoVigencia = (h: number) => (h === 1 ? "1 hora" : h % 24 === 0 ? `${h / 24} día${h === 24 ? "" : "s"}` : `${h} horas`);

function pintarUsuarios(usuarios: FichaUsuario[], invitaciones: InvitacionPendiente[]) {
  $("[data-lista-usuarios]").replaceChildren(
    ...usuarios.map((u) => {
      const li = crear("li", "pa-fila pa-fila--correo");
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", u.usuario + (u.usuario === usuarioActual ? " (tú)" : "")));
      const datos = crear("div", "pa-fila__datos");
      datos.append(crear("span", "", u.dueno ? "Dueño del panel" : `Invitado${u.invitadoPor ? ` por ${u.invitadoPor}` : ""}`));
      const desde = new Date(u.creado);
      if (!Number.isNaN(desde.getTime())) datos.append(crear("span", "", `desde el ${desde.toLocaleDateString("es-CL")}`));
      datos.append(crear("span", "", u.dobleFactor ? "con doble factor" : "sin doble factor"));
      info.append(datos);
      if (!u.dueno) {
        // Permiso del invitado: anular y borrar pedidos (el dueño siempre puede).
        const l = crear("label", "pa-casilla pa-chico");
        const c = crear("input");
        c.type = "checkbox";
        c.checked = u.puedeAnularPedidos === true;
        c.addEventListener("change", () => permisoPedidosPanel(u.usuario, c));
        l.append(c, document.createTextNode(" Puede anular y borrar pedidos"));
        info.append(l);
        if (u.abreTienda) {
          const p = u.permisoTienda;
          const desde = p ? ` · permiso desde el ${diaHora(p.desde)}${p.dadoPor ? `, dado por ${p.dadoPor}` : ""}` : "";
          info.append(crear("div", "pa-fila__datos", tm("Abre y cierra la tienda con su clave") + desde));
        }
      }
      li.append(info);
      if (!u.dueno) {
        const quitar = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Quitar acceso");
        quitar.type = "button";
        quitar.addEventListener("click", () => quitarUsuarioPanel(u.usuario));
        const botones = crear("div", "pa-fila__botones");
        if (u.dobleFactor) {
          const restablecer = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Restablecer doble factor");
          restablecer.type = "button";
          restablecer.addEventListener("click", () => restablecerDobleFactorPanel(u.usuario));
          botones.append(restablecer);
        }
        if (u.abreTienda) {
          const sinTienda = crear("button", "pa-boton pa-boton--suave pa-boton--chico", tm("Quitar permiso de abrir la tienda"));
          sinTienda.type = "button";
          sinTienda.addEventListener("click", () => quitarClaveConstruccionPanel(u.usuario));
          botones.append(sinTienda);
        }
        botones.append(quitar);
        li.append(botones);
      }
      return li;
    })
  );
  $("[data-invitaciones-caja]").hidden = invitaciones.length === 0;
  $("[data-lista-invitaciones]").replaceChildren(
    ...invitaciones.map((i) => {
      const li = crear("li", "pa-fila pa-fila--correo");
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", `Enlace creado el ${fechaHora(i.creada)}`));
      info.append(crear("div", "pa-fila__datos", `Vence el ${fechaHora(i.vence)} · lo creó ${i.por}`));
      const anular = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Anular");
      anular.type = "button";
      anular.addEventListener("click", () => anularInvitacionPanel(i.id));
      const botones = crear("div", "pa-fila__botones");
      botones.append(anular);
      li.append(info, botones);
      return li;
    })
  );
}

async function quitarUsuarioPanel(usuario: string) {
  if (!confirm(`¿Quitarle el acceso al panel a ${usuario}? Se le cierra la sesión al tiro.`)) return;
  const r = await enviar(`${API}/seguridad`, { accion: "quitar-usuario", usuario });
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo quitar.");
  avisar(`${usuario} ya no tiene acceso.`);
  await cargarSeguridad();
}

async function restablecerDobleFactorPanel(usuario: string) {
  if (!confirm(`¿Restablecer el doble factor de ${usuario}? Úsalo solo si perdió su celular y sus códigos de respaldo. Se le cierra la sesión; al volver a entrar solo pedirá su contraseña y podrá activarlo de nuevo.`)) return;
  const r = await enviar(`${API}/seguridad`, { accion: "restablecer-2fa", usuario });
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo restablecer.");
  avisar(`Listo: ${usuario} entra solo con su contraseña. Dile que active el doble factor de nuevo.`);
  await cargarSeguridad();
}

async function permisoPedidosPanel(usuario: string, casilla: HTMLInputElement) {
  const valor = casilla.checked;
  casilla.disabled = true;
  const r = await enviar(`${API}/seguridad`, { accion: "permiso-pedidos", usuario, valor });
  casilla.disabled = false;
  if (siSeCerro(r.status)) return;
  if (!r.ok) {
    casilla.checked = !valor;
    return avisar(r.datos.message || "No se pudo guardar el permiso.");
  }
  avisar(valor ? `${usuario} ya puede anular y borrar pedidos.` : `${usuario} ya no puede anular ni borrar pedidos.`);
}

async function quitarClaveConstruccionPanel(usuario: string) {
  if (!confirm(tm(`¿Quitarle a ${usuario} el permiso de abrir y cerrar la tienda? Su clave deja de servir. Para devolvérselo, crea un código nuevo.`))) return;
  const r = await enviar(`${API}/seguridad`, { accion: "quitar-clave-construccion", usuario });
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo quitar.");
  avisar(tm(`${usuario} ya no puede abrir ni cerrar la tienda.`));
  await cargarSeguridad();
}

function textoEvento(e: EventoConstruccion): string {
  switch (e.tipo) {
    case "codigo-creado":
      return `${e.por} creó un código${e.vence ? ` (vence el ${diaHora(e.vence)})` : ""}`;
    case "codigo-anulado":
      return `${e.por} anuló un código${e.codigoCreado ? ` creado el ${diaHora(e.codigoCreado)}` : ""}`;
    case "permiso-dado":
      return tm(`${e.para} recibió permiso para abrir y cerrar la tienda (código de ${e.por}${e.codigoCreado ? `, creado el ${diaHora(e.codigoCreado)}` : ""})`);
    case "permiso-quitado":
      return tm(`${e.por} le quitó a ${e.para} el permiso para abrir y cerrar la tienda`);
    case "tienda-cerrada":
      return tm(`${e.por} cerró la tienda (aviso de construcción)`);
    case "tienda-abierta":
      return tm(`${e.por} abrió la tienda al público`);
  }
}

function pintarRegistroConstruccion(eventos: EventoConstruccion[]) {
  $("[data-registro-construccion-caja]").hidden = eventos.length === 0;
  $("[data-lista-registro-construccion]").replaceChildren(
    ...eventos.map((e) => {
      const li = crear("li", "pa-fila pa-fila--correo");
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", diaHora(e.fecha)));
      info.append(crear("div", "pa-fila__datos", textoEvento(e)));
      li.append(info);
      return li;
    })
  );
}

function pintarCodigosConstruccion(codigos: CodigoConstruccion[]) {
  $("[data-codigos-construccion-caja]").hidden = codigos.length === 0;
  $("[data-lista-codigos-construccion]").replaceChildren(
    ...codigos.map((c) => {
      const li = crear("li", "pa-fila pa-fila--correo");
      const info = crear("div");
      info.append(crear("div", "pa-fila__nombre", `Código creado el ${fechaHora(c.creado)}`));
      info.append(crear("div", "pa-fila__datos", `Vence el ${fechaHora(c.vence)} · lo creó ${c.por}`));
      const anular = crear("button", "pa-boton pa-boton--suave pa-boton--chico", "Anular");
      anular.type = "button";
      anular.addEventListener("click", async () => {
        if (!confirm("¿Anular este código? Ya no servirá.")) return;
        const r = await enviar(`${API}/seguridad`, { accion: "anular-codigo-construccion", id: c.id });
        if (siSeCerro(r.status)) return;
        if (!r.ok) return avisar(r.datos.message || "No se pudo anular.");
        await cargarSeguridad();
      });
      const botones = crear("div", "pa-fila__botones");
      botones.append(anular);
      li.append(info, botones);
      return li;
    })
  );
}

async function anularInvitacionPanel(id: string) {
  if (!confirm("¿Anular este enlace? Ya no servirá para crear un usuario.")) return;
  const r = await enviar(`${API}/seguridad`, { accion: "anular-invitacion", id });
  if (siSeCerro(r.status)) return;
  if (!r.ok) avisar(r.datos.message || "No se pudo anular.");
  else avisar("Enlace anulado.");
  await cargarSeguridad();
}

async function cargarSeguridad() {
  const r = await obtener<{
    activo: boolean;
    respaldosRestantes: number;
    usuario: string;
    inactividadMinutos: number;
    opcionesInactividad: number[];
    dueno?: boolean;
    usuarios?: FichaUsuario[];
    invitaciones?: InvitacionPendiente[];
    opcionesVigencia?: number[];
    codigosConstruccion?: CodigoConstruccion[];
    registroConstruccion?: EventoConstruccion[];
  }>(`${API}/seguridad`);
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo cargar la seguridad.");
  usuarioActual = r.datos.usuario;
  dobleFactorActivo = r.datos.activo;
  $("[data-estado-2fa]").textContent = r.datos.activo
    ? `Activado. Te quedan ${r.datos.respaldosRestantes} códigos de respaldo.`
    : "Desactivado.";
  $("[data-2fa-apagado]").hidden = r.datos.activo;
  $("[data-2fa-encendido]").hidden = !r.datos.activo;
  $("[data-2fa-propuesta]").hidden = true;
  for (const el of $$("[data-si-2fa]")) el.hidden = !r.datos.activo;
  $("[data-usuarios-caja]").hidden = !r.datos.dueno;
  if (r.datos.dueno) {
    const vig = $<HTMLSelectElement>("[data-vigencia]");
    vig.replaceChildren(...(r.datos.opcionesVigencia || []).map((h) => new Option(textoVigencia(h), String(h))));
    vig.value = "24";
    pintarUsuarios(r.datos.usuarios || [], r.datos.invitaciones || []);
  }
  // Códigos para abrir y cerrar la tienda: solo el dueño, y solo si el sitio montó el interruptor.
  const conInterruptor = Boolean(r.datos.dueno) && !$("[data-construccion]").hidden;
  $("[data-clave-construccion-caja]").hidden = !conInterruptor;
  if (conInterruptor) {
    const vc = $<HTMLSelectElement>("[data-vigencia-construccion]");
    vc.replaceChildren(...(r.datos.opcionesVigencia || []).map((h) => new Option(textoVigencia(h), String(h))));
    vc.value = "24";
    pintarCodigosConstruccion(r.datos.codigosConstruccion || []);
    pintarRegistroConstruccion(r.datos.registroConstruccion || []);
  }
  const sel = $<HTMLSelectElement>("[data-inactividad]");
  sel.replaceChildren(...r.datos.opcionesInactividad.map((m) => new Option(`${m} minutos`, String(m))));
  sel.value = String(r.datos.inactividadMinutos);
}

function mostrarRespaldos(codigos: string[]) {
  $("[data-lista-respaldos]").replaceChildren(...codigos.map((c) => crear("li", "", c)));
  $("[data-respaldos]").hidden = false;
}
$("[data-respaldos-listo]").addEventListener("click", async () => {
  $("[data-respaldos]").hidden = true;
  $("[data-lista-respaldos]").replaceChildren();
  await cargarSeguridad();
});

$("[data-2fa-proponer]").addEventListener("click", async () => {
  const r = await enviar<{ qr: string; secretoLegible: string }>(`${API}/seguridad`, { accion: "proponer" });
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo iniciar.");
  // El QR (SVG del servidor) se muestra como IMAGEN: un SVG dentro de <img> no ejecuta nada.
  $<HTMLImageElement>("[data-2fa-qr]").src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(r.datos.qr);
  $("[data-2fa-secreto]").textContent = r.datos.secretoLegible;
  $("[data-2fa-propuesta]").hidden = false;
});

function formSeguridad(nombre: string, armar: (d: FormData) => Promise<Record<string, unknown>> | Record<string, unknown>, listo: (datos: Record<string, any>) => void) {
  $<HTMLFormElement>(`[data-form="${nombre}"]`).addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget as HTMLFormElement;
    errorDe(f);
    await conBoton(f, async () => {
      let cuerpo: Record<string, unknown>;
      try {
        cuerpo = await armar(new FormData(f));
      } catch (err) {
        return errorDe(f, err instanceof Error ? err.message : "Revisa los datos.");
      }
      const r = await enviar(`${API}/seguridad`, cuerpo);
      if (siSeCerro(r.status)) return;
      if (!r.ok) return errorDe(f, r.datos.message || "No se pudo completar.");
      f.reset();
      listo(r.datos);
    });
  });
}

formSeguridad("2fa-activar", (d) => ({ accion: "activar", codigo: String(d.get("codigo") || "").trim() }), (datos) => {
  $("[data-2fa-propuesta]").hidden = true;
  $("[data-2fa-apagado]").hidden = true;
  mostrarRespaldos(datos.respaldos);
  avisar("Doble factor activado.");
});
formSeguridad("2fa-respaldos", (d) => ({ accion: "renovar-respaldos", codigo: String(d.get("codigo") || "").trim() }), (datos) => mostrarRespaldos(datos.respaldos));
formSeguridad(
  "2fa-desactivar",
  async (d) => ({ accion: "desactivar", derivado: await derivarClave(String(d.get("clave") || ""), usuarioActual), codigo: String(d.get("codigo") || "").trim() }),
  async () => {
    avisar("Doble factor desactivado.");
    await cargarSeguridad();
  }
);
formSeguridad(
  "clave",
  async (d) => {
    const nueva = String(d.get("nueva") || "");
    if (nueva.length < 10) throw new Error("La contraseña nueva debe tener al menos 10 caracteres.");
    if (nueva !== d.get("repetir")) throw new Error("Las contraseñas nuevas no coinciden.");
    return {
      accion: "cambiar-clave",
      derivadoActual: await derivarClave(String(d.get("actual") || ""), usuarioActual),
      derivadoNuevo: await derivarClave(nueva, usuarioActual),
      codigo: dobleFactorActivo ? String(d.get("codigo") || "").trim() : "",
    };
  },
  (datos) => avisar(datos.sesionesCerradas ? `Contraseña cambiada. Cerramos ${datos.sesionesCerradas} sesión(es) en otros equipos.` : "Contraseña cambiada.")
);

formSeguridad(
  "invitar",
  async (d) => ({
    accion: "invitar",
    horas: Number(d.get("horas")),
    derivado: await derivarClave(String(d.get("clave") || ""), usuarioActual),
    codigo: dobleFactorActivo ? String(d.get("codigo") || "").trim() : "",
  }),
  async (datos) => {
    const enlace = `${location.origin}/admin/#invitacion=${datos.token}`;
    $<HTMLInputElement>("[data-enlace-texto]").value = enlace;
    $("[data-enlace-vence]").textContent = `en ${textoVigencia(datos.horas)}`;
    $("[data-enlace-invitacion]").hidden = false;
    $<HTMLFormElement>('[data-form="invitar"]').hidden = true;
    await cargarSeguridad();
  }
);
formSeguridad(
  "codigo-construccion",
  async (d) => ({
    accion: "codigo-construccion",
    horas: Number(d.get("horas")),
    derivado: await derivarClave(String(d.get("clave") || ""), usuarioActual),
    codigo: dobleFactorActivo ? String(d.get("codigo") || "").trim() : "",
  }),
  async (datos) => {
    $<HTMLInputElement>("[data-codigo-construccion-texto]").value = datos.codigoConstruccion;
    $("[data-codigo-construccion-vence]").textContent = `en ${textoVigencia(datos.horas)}`;
    $("[data-codigo-construccion]").hidden = false;
    $<HTMLFormElement>('[data-form="codigo-construccion"]').hidden = true;
    await cargarSeguridad();
  }
);
$("[data-codigo-construccion-copiar]").addEventListener("click", async () => {
  const campo = $<HTMLInputElement>("[data-codigo-construccion-texto]");
  try {
    await navigator.clipboard.writeText(campo.value);
    avisar("Código copiado.");
  } catch {
    campo.select();
    avisar("Selecciónalo y cópialo con Ctrl+C (o mantén presionado en el celular).");
  }
});
$("[data-codigo-construccion-listo]").addEventListener("click", () => {
  $<HTMLInputElement>("[data-codigo-construccion-texto]").value = "";
  $("[data-codigo-construccion]").hidden = true;
  $<HTMLFormElement>('[data-form="codigo-construccion"]').hidden = false;
});

$("[data-enlace-copiar]").addEventListener("click", async () => {
  const campo = $<HTMLInputElement>("[data-enlace-texto]");
  try {
    await navigator.clipboard.writeText(campo.value);
    avisar("Enlace copiado. Pégalo en WhatsApp o en un correo.");
  } catch {
    campo.select();
    avisar("Selecciónalo y cópialo con Ctrl+C (o mantén presionado en el celular).");
  }
});
$("[data-enlace-listo]").addEventListener("click", () => {
  $<HTMLInputElement>("[data-enlace-texto]").value = "";
  $("[data-enlace-invitacion]").hidden = true;
  $<HTMLFormElement>('[data-form="invitar"]').hidden = false;
});

$<HTMLSelectElement>("[data-inactividad]").addEventListener("change", async (e) => {
  const minutos = Number((e.currentTarget as HTMLSelectElement).value);
  const r = await enviar(`${API}/seguridad`, { accion: "inactividad", minutos });
  if (siSeCerro(r.status)) return;
  if (!r.ok) return avisar(r.datos.message || "No se pudo guardar.");
  iniciarInactividad(minutos * 60);
  avisar(`Listo: la sesión se cerrará tras ${minutos} minutos sin uso.`);
});

iniciar();
