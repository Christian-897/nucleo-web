/**
 * AYUDA DEL PANEL: respuestas cortas y un buscador que corre en el navegador
 * (sin servicios externos). La pantalla está en ui-defecto/ayuda-vista.ts.
 *
 * Reglas del contenido:
 *  - Español neutro, de "tú", con los nombres EXACTOS de los botones.
 *  - Genérico: sirve a cualquier sitio del núcleo. Los temas de secciones
 *    opcionales llevan `requiere` (un selector del panel): si esa parte está
 *    oculta en el sitio, el tema no se muestra.
 *  - Solo texto. `**así**` se muestra en negrita; no se interpreta HTML.
 *  - Al cambiar un botón o una función del panel, actualizar aquí también.
 */

import { textoSegunModo, type ModoPanel } from "./modo";

export type SeccionAyuda =
  | "general"
  | "resumen"
  | "productos"
  | "categorias"
  | "portada"
  | "sitio"
  | "pedidos"
  | "despacho"
  | "mensajes"
  | "resenas"
  | "suscriptores"
  | "seguridad";

/** Nombre visible de cada sección y la pestaña a la que lleva "Ir a…". */
export const SECCIONES_AYUDA: Record<SeccionAyuda, { nombre: string; pestana?: string }> = {
  general: { nombre: "Lo básico" },
  resumen: { nombre: "Resumen y estado de la tienda", pestana: "resumen" },
  productos: { nombre: "Productos", pestana: "productos" },
  categorias: { nombre: "Categorías", pestana: "categorias" },
  portada: { nombre: "Portada", pestana: "portada" },
  sitio: { nombre: "Diseño y textos", pestana: "sitio" },
  pedidos: { nombre: "Pedidos", pestana: "pedidos" },
  despacho: { nombre: "Despacho y retiro", pestana: "pedidos" },
  mensajes: { nombre: "Mensajes", pestana: "mensajes" },
  resenas: { nombre: "Reseñas", pestana: "resenas" },
  suscriptores: { nombre: "Suscriptores y boletines", pestana: "suscriptores" },
  seguridad: { nombre: "Seguridad y usuarios", pestana: "seguridad" },
};

export type BloqueAyuda = string | { pasos: string[] } | { nota: string };

export interface TemaAyuda {
  id: string;
  seccion: SeccionAyuda;
  titulo: string;
  /** Otras formas de decirlo (sinónimos, palabras de la calle). Solo para buscar. */
  palabras: string[];
  contenido: BloqueAyuda[];
  /** Selector del panel que debe estar visible para mostrar el tema. */
  requiere?: string;
  /** Solo lo hace la persona dueña del panel. */
  soloDueno?: boolean;
  /**
   * Solo en ese modo del panel (v0.49). Sin esto, el tema sirve en los dos
   * y en modo servicios se adapta solo con textoSegunModo.
   */
  modo?: ModoPanel;
}

export const TEMAS_AYUDA: TemaAyuda[] = [
  // ───────────── lo básico ─────────────
  {
    id: "entrar",
    seccion: "general",
    titulo: "Cómo entrar al panel",
    palabras: ["ingresar", "login", "iniciar sesión", "acceder", "dirección del panel", "admin"],
    contenido: [
      { pasos: ["Escribe en el navegador la dirección de tu tienda seguida de **/admin** (por ejemplo, tutienda.cl/admin).", "Escribe tu **usuario** y tu **contraseña**.", "Si activaste el doble factor, escribe el código de 6 dígitos de tu app y toca **Verificar**."] },
      "Funciona igual desde el computador y desde el celular.",
    ],
  },
  {
    id: "sesion-cerrada",
    seccion: "general",
    titulo: "El panel me sacó solo",
    palabras: ["se cerró", "me echó", "me deslogueó", "sesión", "inactividad", "tiempo", "volver a entrar", "se cierra"],
    contenido: [
      "Por seguridad, si no usas el panel durante un rato la sesión se cierra sola. Vuelve a entrar con tu usuario y contraseña.",
      "Puedes elegir cuánto espera (15, 30 o 60 minutos) en **Seguridad → Cierre por inactividad**.",
    ],
  },
  {
    id: "no-veo-cambio",
    seccion: "general",
    titulo: "Hice un cambio y no lo veo en la tienda",
    palabras: ["no se actualiza", "no aparece", "no cambia", "sigue igual", "recargar", "actualizar", "demora"],
    contenido: [
      "Los cambios se ven en unos segundos. Si no los ves:",
      { pasos: ["Revisa que hayas tocado **Guardar cambios**.", "Recarga la página de la tienda (tecla **F5**, o desliza hacia abajo en el celular).", "Si sigue igual, ábrela en una ventana de incógnito."] },
      "Para ver la tienda desde el panel, toca **Ver tienda** (arriba).",
    ],
  },
  {
    id: "no-se-hace-en-panel",
    seccion: "general",
    titulo: "Qué cosas no se hacen desde el panel",
    palabras: ["claves de pago", "dominio", "correo del sitio", "flow", "mercado pago", "api", "administrador", "soporte"],
    contenido: [
      "Desde el panel manejas productos, pedidos, textos, fotos y despacho. Estas otras cosas las hace quien administra tu sitio:",
      { pasos: ["Las claves de tus medios de pago (por ejemplo, Flow o Mercado Pago).", "El correo desde el que salen los avisos de la tienda.", "El dominio (la dirección de la web).", "Cambios de diseño más grandes que los de **Diseño y textos**."] },
      { nota: "Nunca envíes contraseñas ni claves por WhatsApp o correo." },
    ],
  },

  {
    id: "boletas",
    seccion: "general",
    modo: "tienda",
    titulo: "Boletas: cómo queda cada venta con su boleta",
    palabras: ["boleta", "boleta electrónica", "factura", "sii", "impuestos", "voucher", "comprobante de pago", "modelo de emisión", "e-boleta", "documento tributario", "transferencia", "proveedor de boletas", "automatizar boletas"],
    contenido: [
      "La boleta se maneja con el **SII** (el panel no la emite). Depende de cómo pagó el cliente:",
      "**Con tarjeta de débito o crédito** (también en ventas por internet, como las que pasan por Flow o Mercado Pago): según el SII, el comprobante de pago vale como boleta electrónica. Para eso declaras tu modelo de emisión una sola vez:",
      { pasos: ["Entra a **sii.cl → Servicios Online → Boleta de Ventas y Servicios Electrónica**.", "Toca **Declaración de Modelo de Emisión** e ingresa con tu RUT y Clave Tributaria.", "Elige **«No emito Boleta de Ventas y Servicios cuando recibo un pago electrónico»**.", "Toca **Enviar declaración**, luego **Confirmar**, y descarga el comprobante."] },
      { nota: "El modelo rige desde el momento en que lo declaras y solo se puede cambiar una vez al día; el SII recomienda hacerlo el día 1 del mes. Después de declararlo, no emitas otra boleta por esos pagos: quedaría duplicada." },
      "**Por transferencia o en efectivo:** el SII exige siempre boleta electrónica. Emítela gratis en la app **e-Boleta** del SII o en sii.cl cuando confirmes el pago. El monto y los datos del comprador están en **Pedidos**.",
      "**Otros medios dentro de Flow o Mercado Pago** (por ejemplo, pagar con saldo de la cuenta o con transferencia): pregúntale a tu contador si esa venta necesita boleta.",
      "**Factura:** si un cliente la pide para su empresa, se emite en el sistema de facturación del SII. El comprobante de pago no reemplaza una factura.",
      "Antes de declarar el modelo, confírmalo con tu contador (depende de tu situación tributaria) y pregúntales a Flow y a Mercado Pago si informan esos pagos al SII.",
      { nota: "Si no te confirman que su comprobante vale como boleta, debes emitir una boleta electrónica por cada venta: gratis y a mano en el sistema del SII (app e-Boleta o sii.cl), o de forma automática contratando un proveedor autorizado por el SII (con costo mensual)." },
    ],
  },

  // ───────────── resumen ─────────────
  {
    id: "resumen",
    seccion: "resumen",
    modo: "tienda",
    titulo: "Qué muestra el Resumen",
    palabras: ["ventas", "cuánto vendí", "estadísticas", "métricas", "gráficos", "más vendidos", "inicio del panel", "venta promedio"],
    contenido: [
      "Es lo primero que ves al entrar: ventas de hoy, de los últimos 7 y 30 días, la venta promedio por pedido y, más abajo, gráficos por día, los productos más vendidos y los medios de pago.",
      "Si tienes pedidos por despachar, aparece un aviso amarillo con el botón **Ver pedidos**.",
      "Los pedidos anulados no se cuentan en las ventas.",
    ],
  },
  {
    id: "revision-pagos",
    seccion: "resumen",
    modo: "tienda",
    titulo: "«Hay cosas que revisar» en la Revisión de pagos",
    palabras: ["flow no reconoce", "pago no reconocido", "alerta", "cuadra", "cobro", "revisar pago", "pago dudoso", "no se pudo iniciar el pago", "falla el pago", "no puedo pagar", "error al pagar"],
    requiere: "[data-revision]",
    contenido: [
      "Si un cliente intentó pagar y **no se pudo iniciar el pago**, aquí aparece un aviso rojo con el motivo en palabras simples (por ejemplo, «Flow no reconoce la API Key» o «Mercado Pago no autoriza a esta cuenta a cobrar todavía»). Muéstraselo a quien mantiene tu sitio. El aviso se borra solo cuando un pago con ese medio funcione.",
      "La **Revisión de pagos** compara lo que cobró Flow con los pedidos de la tienda. Si algo no cuadra, te muestra el pedido y por qué.",
      { nota: "No despaches un pedido marcado aquí hasta confirmar el pago en tu cuenta de Flow." },
      "Si era una compra de prueba, anúlala en **Pedidos**. Las devoluciones no aparecen aquí: revísalas en tu cuenta de Flow → Reembolsos.",
    ],
  },
  {
    id: "visitas",
    seccion: "resumen",
    modo: "tienda",
    titulo: "Cuántas personas visitan la tienda",
    palabras: ["visitas", "visitantes", "tráfico", "páginas vistas", "gente que entra", "conversión", "compran"],
    contenido: [
      "En **Resumen → Visitas** ves cuántas personas entraron, qué páginas miraron y qué porcentaje terminó comprando. Puedes ver los últimos 7 o 30 días.",
      "Si dice que no están conectadas, quien administra tu sitio puede activarlas.",
    ],
  },
  {
    id: "google-analytics",
    seccion: "resumen",
    modo: "tienda",
    titulo: "Ver las estadísticas en Google Analytics",
    palabras: ["google analytics", "analytics", "analitycs", "estadísticas", "estadisticas", "informes", "de dónde llegan", "de dónde vienen las visitas", "tiempo real", "comercio electrónico", "productos más vendidos en analytics"],
    requiere: "[data-google-analytics]",
    contenido: [
      "Tu tienda está conectada a **Google Analytics**. Ahí ves quién visita la tienda: cuántas personas, de dónde llegan, qué productos miran, cuáles agregan al carrito y cuáles compran.",
      { pasos: ["En **Resumen**, baja hasta **Google Analytics** y toca **Abrir Google Analytics ↗** (o entra a analytics.google.com; también está la app **Google Analytics** para el celular).", "Entra con la cuenta de Google con que creaste Analytics. Arriba a la izquierda debe aparecer tu tienda.", "Toca **Informes** (el segundo ícono de la izquierda) y elige arriba a la derecha el período, por ejemplo **Últimos 28 días**."] },
      "Los informes que más sirven:",
      { pasos: ["**Informes → Tiempo real**: quién está en la tienda ahora mismo.", "**Informes → Resumen de informes**: cuántas personas visitaron la tienda.", "**Informes → Adquisición → Adquisición de tráfico**: de dónde llegan (Google, Instagram, Facebook, WhatsApp o directo).", "**Informes → Interacción → Páginas y pantallas**: qué páginas y productos miran más.", "**Informes → Monetización → Compras de comercio electrónico**: qué productos se agregan al carrito y cuáles se compran.", "**Informes → Monetización → Resumen**: cuánto se vendió (de quienes aceptaron las cookies).", "**Informes → Usuario**: países, ciudades y aparatos (celular o computador)."] },
      "Google cambia a veces los nombres del menú: si no encuentras uno, escribe lo que buscas en el buscador de arriba de Analytics (por ejemplo «adquisición de tráfico»).",
      "Un uso práctico: el día que subas una publicación o historia con el enlace a la tienda, revisa **Adquisición de tráfico** para ver cuántas personas llegaron desde Instagram y si agregaron productos al carrito.",
      "Los informes se completan **unas horas después** (hasta un día); el aviso «Todavía no se han recibido datos» de los primeros días se va solo. Para revisar que funciona, mira **Tiempo real** mientras abres la tienda en tu celular y tocas **Aceptar** en el aviso de cookies.",
    ],
  },
  {
    id: "clarity",
    seccion: "resumen",
    modo: "tienda",
    titulo: "Ver cómo usan la tienda: mapas de calor y grabaciones (Clarity)",
    palabras: ["clarity", "microsoft clarity", "mapa de calor", "mapas de calor", "heatmap", "grabaciones", "grabación", "videos de visitas", "dónde hacen clic", "dónde tocan", "abandonan", "se confunden"],
    requiere: "[data-clarity]",
    contenido: [
      "Tu tienda está conectada a **Microsoft Clarity**, un servicio gratis que muestra **cómo** usan la tienda las personas: dónde tocan, hasta dónde bajan y en qué parte se van. Las grabaciones son anónimas y **no muestran lo que escriben** en los formularios.",
      { pasos: ["En **Resumen**, baja hasta **Microsoft Clarity** y toca **Abrir Clarity ↗** (o entra a clarity.microsoft.com).", "Entra con la cuenta con que te dieron acceso (Google o Microsoft) y elige el proyecto de tu tienda.", "Arriba elige el período, por ejemplo **Últimos 7 días**."] },
      "Lo que más sirve:",
      { pasos: ["**Mapas de calor**: elige una página (por ejemplo, la de un producto) y mira dónde tocan más y hasta dónde llegan bajando. Si casi nadie llega al botón **Agregar al carrito**, conviene subir la información importante.", "**Grabaciones**: videos de visitas reales. Filtra por el evento **agregar_carrito**, **ir_a_pagar** o **compra** para ver solo a quienes llegaron a ese paso, o por **Clics de rabia** (tocan varias veces algo que no responde) para encontrar problemas.", "**Panel**: un resumen de clics muertos, clics de rabia y cuánto bajan en las páginas."] },
      "Un uso práctico: si en **Pedidos** ves pocas compras pero muchos carritos, revisa en Clarity las grabaciones con **ir_a_pagar** para ver en qué paso se quedan.",
      { nota: "Clarity **solo graba a quienes aceptan las cookies** y oculta lo que se escribe en los formularios. En Clarity → **Configuración → Enmascaramiento** debe quedar en **Equilibrado** o **Estricto**; no lo cambies a «Relajado»." },
    ],
  },
  {
    id: "pixel-meta",
    seccion: "resumen",
    modo: "tienda",
    titulo: "El píxel de Meta: medir tus anuncios de Facebook e Instagram",
    palabras: ["meta", "píxel", "pixel", "facebook", "instagram", "anuncios", "publicidad", "campañas", "administrador de eventos", "administrador de anuncios", "conversiones", "fbq", "pegar el código", "no se ha detectado ningún píxel", "no detecta el píxel", "configurar eventos", "probar eventos"],
    requiere: "[data-pixel-meta]",
    contenido: [
      "Tu tienda tiene conectado el **píxel de Meta**. Le cuenta a Meta qué pasa en la tienda: cuántos **visitan**, cuántos **agregan al carrito**, cuántos **van a pagar** y cuántos **compran** (con qué productos y por cuánto). Con eso Meta te dice qué anuncios venden y se los muestra a personas parecidas a quienes compran.",
      { pasos: ["**PageView**: alguien vio una página de la tienda.", "**AddToCart**: agregó un producto al carrito.", "**InitiateCheckout**: completó sus datos y fue a pagar.", "**Purchase**: la compra quedó pagada."] },
      "Para ver que funciona:",
      { pasos: ["En **Resumen**, baja hasta **Píxel de Meta** y toca **Abrir el Administrador de eventos ↗** (o entra a business.facebook.com/events_manager2).", "Entra con la cuenta de Facebook con que creaste el píxel y elige tu píxel en **Orígenes de datos**.", "En **Información general** ves los eventos que llegan cada día.", "Para probar: abre la tienda en tu celular en incógnito, toca **Aceptar** en el aviso de cookies y agrega un producto al carrito. En unos minutos aparecen **PageView** y **AddToCart** (los gráficos pueden tardar hasta una hora)."] },
      "Para usarlo en tus anuncios (antes, comprueba con **Probar eventos** que llegan los eventos):",
      { pasos: ["En el **Administrador de anuncios**, al crear una campaña elige el objetivo **Ventas**.", "Cuando te pida el **conjunto de datos** o píxel, elige el de tu tienda y como evento de conversión **Compra**. Si todavía hay pocas compras, puedes empezar con **Agregar al carrito**.", "En el anuncio, como **URL del sitio web** pon la página exacta del producto (no solo la portada) y como botón **Comprar**.", "Los primeros días Meta está **aprendiendo**: no cambies nada durante 3 a 7 días, porque cada cambio grande lo hace empezar de nuevo.", "Con la campaña andando, la columna **Resultados** te muestra cuántas compras o carritos trajo cada anuncio y cuánto costó cada uno. Apaga los que gastan sin vender."] },
      { nota: "Si Meta te pide **pegar el código del píxel** en tu sitio, no tienes que hacerlo: ya está instalado en la tienda." },
      "Si Meta dice **«No se ha detectado ningún píxel en este sitio web»** (por ejemplo en **Configurar eventos**), es normal: Meta revisa la tienda como alguien que todavía no aceptó las cookies, y el píxel se activa solo después de **Aceptar**. **No uses «Configurar eventos»**: los eventos ya están instalados y se contarían dos veces. Para comprobar que funciona, usa **Probar eventos**:",
      { pasos: ["En tu píxel, abre la pestaña **Probar eventos**.", "Escribe la dirección de tu tienda y toca **Abrir sitio web**.", "En la tienda que se abre, toca **Aceptar** en el aviso de cookies, entra a un producto y agrégalo al carrito.", "Vuelve a la pestaña de Meta: en uno o dos minutos aparecen **PageView** y **AddToCart**."] },
      "Si en **Probar eventos** no aparece nada: usa **Chrome** en una ventana normal (no incógnito) y sin bloqueadores de publicidad. Firefox en ventana privada y las extensiones tipo «AdBlock» bloquean el píxel.",
      { nota: "El píxel **solo mide a quienes aceptan las cookies** y nunca recibe nombres, correos ni teléfonos de tus clientes. Si Meta no ve una venta que sí tuviste, esa persona rechazó las cookies, usa un bloqueador de publicidad o no volvió a la tienda después de pagar. La venta igual está en **Pedidos**." },
    ],
  },
  {
    id: "pixel-meta-compartir",
    seccion: "resumen",
    modo: "tienda",
    titulo: "¿Se puede compartir el píxel de Meta? (número, acceso y seguridad)",
    palabras: ["compartir píxel", "compartir pixel", "dar acceso al píxel", "agencia", "community manager", "número del píxel", "id del píxel", "es secreto", "permisos de tráfico", "lista de permitidos", "eventos falsos", "socio"],
    requiere: "[data-pixel-meta]",
    contenido: [
      "**El número del píxel no es secreto**: está en el código de tu tienda y cualquiera lo puede ver, así funcionan todos los píxeles. Puedes compartirlo sin problema.",
      "Para que nadie lo use en otra página y te mande datos falsos, limita desde dónde acepta datos:",
      { pasos: ["En el **Administrador de eventos**, elige tu píxel y abre **Configuración**.", "Busca **Permisos de tráfico** (o «Lista de permitidos»).", "Agrega solo el dominio de tu tienda y elige bloquear los demás sitios."] },
      "Si una agencia o la persona que te maneja los anuncios necesita usar tu píxel:",
      { pasos: ["Dale acceso desde **Configuración del negocio** de Meta (Orígenes de datos → Conjuntos de datos / Píxeles → **Asignar socio** o **Asignar personas**), con **su propia cuenta**.", "Dale el permiso mínimo que necesite.", "Quítale el acceso cuando dejen de trabajar juntos."] },
      { nota: "**Nunca compartas tu usuario, contraseña ni códigos de verificación de Facebook.** Para dar acceso no hacen falta." },
    ],
  },
  {
    id: "medicion-numeros",
    seccion: "resumen",
    modo: "tienda",
    titulo: "Por qué Analytics, Clarity o Meta muestran menos visitas o ventas que las reales",
    palabras: ["no coinciden", "no cuadran", "menos visitas", "faltan ventas", "números distintos", "diferencia", "no aparece la prueba", "bloqueador"],
    requiere: "[data-medicion]",
    contenido: [
      "Es normal. **Google Analytics, Clarity y Meta solo cuentan a quienes tocan «Aceptar»** en el aviso de cookies, y tampoco a quienes usan un bloqueador de publicidad. En cambio, **Resumen → Visitas** cuenta a todos (sin cookies) y **Pedidos** tiene todas las ventas.",
      { pasos: ["Para saber **cuánto vendiste**: **Pedidos** y **Resumen**.", "Para saber **de dónde llega la gente y qué anuncio funciona mejor**: Google Analytics y Meta. Míralos como tendencia (qué sube, qué baja), no como número exacto."] },
      "Si hiciste una prueba y no aparece nada: revisa que tocaste **Aceptar**, prueba en el celular en una pestaña de incógnito (sin bloqueadores) y espera unos minutos. Si sigue sin aparecer, avísale a quien administra tu sitio.",
      "Tus clientes **siempre pueden comprar sin aceptar** las cookies: no cambia nada de la compra.",
    ],
  },
  {
    id: "aviso-cookies",
    seccion: "resumen",
    modo: "tienda",
    titulo: "El aviso de cookies de la tienda",
    palabras: ["cookies", "galletas", "aviso de cookies", "aceptar cookies", "rechazar cookies", "privacidad", "consentimiento", "banner", "ley de datos"],
    requiere: "[data-medicion]",
    contenido: [
      "Como tu tienda usa medición (por ejemplo, Google Analytics, Microsoft Clarity o el píxel de Meta), a cada persona le aparece abajo un aviso para **Aceptar** o **Rechazar** las cookies de medición. Es para cumplir con la protección de datos: nadie es medido sin aceptar.",
      { pasos: ["**Aceptar**: se activa la medición para esa persona.", "**Rechazar**: no se activa nada. Puede comprar igual, sin ninguna diferencia.", "La decisión se recuerda **180 días** en ese navegador; después se vuelve a preguntar.", "Para cambiarla, en el pie de la tienda está **Preferencias de cookies**."] },
      "Si quieres ver el aviso otra vez (para probar), toca **Preferencias de cookies** en el pie de la tienda.",
      { nota: "Tu **política de privacidad** debe decir que usas cookies de medición y con qué herramienta. Si no lo dice, pídele a quien administra tu sitio que la actualice." },
    ],
  },
  {
    id: "cerrar-tienda",
    seccion: "resumen",
    titulo: "Cerrar la tienda un tiempo (vacaciones)",
    palabras: ["vacaciones", "cerrar", "pausar", "en construcción", "mantención", "ocultar tienda", "aviso", "suspender ventas"],
    requiere: "[data-construccion]",
    contenido: [
      { pasos: ["Ve a **Resumen**.", "En el cuadro **Estado de la tienda**, toca **Mostrar aviso de construcción** y confirma."] },
      "Los clientes verán el aviso «Sitio en construcción» y no podrán ver productos ni comprar. No se borra nada: productos, pedidos y textos quedan igual.",
      "Mientras está cerrada, una banda amarilla arriba te lo recuerda. Tú sí puedes ver la tienda con **Ver tienda**.",
      "El cambio tarda hasta un minuto en verse para todos.",
      "Si el panel te muestra el campo **Tu clave para abrir o cerrar la tienda**, escríbela antes de tocar el botón. Si no ves el botón, necesitas un código del dueño del panel (ver «Usar el código para abrir y cerrar la tienda»).",
    ],
  },
  {
    id: "abrir-tienda",
    seccion: "resumen",
    titulo: "Abrir la tienda al público",
    palabras: ["abrir", "lanzar", "publicar", "quitar aviso", "reabrir", "volver a vender", "construcción"],
    requiere: "[data-construccion]",
    contenido: [
      { pasos: ["Ve a **Resumen**.", "En **Estado de la tienda**, toca **Abrir la tienda al público** y confirma."] },
      "Si no aparece el botón y dice que está encendido desde Cloudflare, pídele a quien administra tu sitio que lo abra.",
      "Si te pide **Tu clave para abrir o cerrar la tienda**, escribe la clave que creaste. Si te equivocas 5 veces, espera 15 minutos.",
      "Si no aparece el botón ni el enlace **Cambiar**, necesitas un código del dueño del panel.",
    ],
  },

  {
    id: "pagos-recibidos",
    seccion: "resumen",
    titulo: "Ver los pagos que hicieron tus clientes desde el sitio",
    palabras: ["pagos", "anticipo", "saldo", "abono", "cuánto me pagaron", "transferencia", "flow", "mercado pago", "cuotas", "comprobante"],
    requiere: "[data-pagos]",
    contenido: [
      "En **Resumen → Pagos recibidos** ves cada pago hecho desde la página **Pagar** del sitio: monto, quién pagó, qué pagó (anticipo, saldo o extra), con qué medio y cuándo. El más nuevo aparece arriba.",
      "Solo aparecen los pagos **ya confirmados** por Flow o Mercado Pago. Cuando alguien paga, también te llega un correo de aviso, y a quien pagó le llega su comprobante.",
      "Si la persona pagó en cuotas, a ti igual te llega el total: las cuotas las paga ella a su banco.",
      { nota: "El monto lo escribe quien paga. Antes de empezar o entregar un trabajo, revisa que calce con lo que acordaron." },
    ],
  },
  // ── Resumen en modo servicios (v0.49): sin ventas ni pedidos ──
  {
    id: "resumen-servicios",
    seccion: "resumen",
    modo: "servicios",
    titulo: "Qué muestra el Resumen",
    palabras: ["inicio del panel", "estadísticas", "métricas", "cuántos entran", "estado del sitio"],
    contenido: [
      "Es lo primero que ves al entrar: el **estado del sitio** (si está publicado o con el aviso de construcción) y las **visitas** de los últimos 7 o 30 días.",
      "Las solicitudes de cotización y los mensajes están en la pestaña **Mensajes**. Si hay nuevos, la pestaña muestra un número.",
    ],
  },
  {
    id: "visitas-servicios",
    seccion: "resumen",
    modo: "servicios",
    titulo: "Cuántas personas visitan el sitio",
    palabras: ["visitas", "visitantes", "tráfico", "páginas vistas", "gente que entra", "de dónde llegan"],
    contenido: [
      "En **Resumen → Visitas** ves cuántas personas entraron, qué páginas miraron, de dónde llegaron y desde qué aparato. Puedes ver los últimos 7 o 30 días.",
      "Si dice que no están conectadas, quien administra tu sitio puede activarlas.",
    ],
  },
  {
    id: "medicion-servicios",
    seccion: "resumen",
    modo: "servicios",
    titulo: "Google Analytics, Clarity y el píxel de Meta",
    palabras: ["google analytics", "analytics", "clarity", "mapa de calor", "grabaciones", "meta", "píxel", "pixel", "anuncios", "cookies", "aviso de cookies"],
    requiere: "[data-medicion]",
    contenido: [
      "Si tu sitio tiene medición conectada, en **Resumen** aparece un cuadro por cada servicio con su botón para abrirlo:",
      { pasos: ["**Google Analytics**: cuántas personas visitan el sitio, de dónde llegan (Google, Instagram, WhatsApp) y qué páginas miran.", "**Microsoft Clarity**: mapas de calor y grabaciones anónimas, para ver hasta dónde bajan y dónde se confunden.", "**Píxel de Meta**: mide qué pasa en el sitio después de que alguien ve o toca tus anuncios de Facebook e Instagram."] },
      "Estos servicios **solo cuentan a quienes tocan «Aceptar»** en el aviso de cookies, así que muestran menos visitas que **Resumen → Visitas**. Míralos como tendencia, no como número exacto.",
      { nota: "Tu política de privacidad debe decir que usas cookies de medición. Si no lo dice, pídele a quien administra tu sitio que la actualice." },
    ],
  },

  // ───────────── productos ─────────────
  {
    id: "producto-nuevo",
    seccion: "productos",
    titulo: "Subir un producto nuevo",
    palabras: ["agregar producto", "crear producto", "publicar producto", "nuevo artículo", "cargar producto"],
    contenido: [
      { pasos: ["Ve a **Productos** y toca **+ Nuevo producto**.", "Toca **Agregar fotos** y elige una o varias.", "Completa **Nombre**, **Precio (CLP)** y **Disponible** (cuántas unidades tienes).", "Elige la **Categoría** y el **Tipo**: Físico si se despacha, Digital si es un curso o patrón que se envía por correo.", "Escribe la **Descripción**.", "Toca **Guardar cambios**."] },
      "En unos segundos aparece en la tienda.",
    ],
  },
  {
    id: "cambiar-precio",
    seccion: "productos",
    titulo: "Cambiar el precio de un producto",
    palabras: ["precio", "valor", "subir precio", "bajar precio", "oferta", "descuento", "rebaja", "cuánto cuesta", "cupón", "código de descuento", "liquidación"],
    contenido: [
      { pasos: ["Ve a **Productos** y toca **Editar** en el producto.", "Cambia el número en **Precio (CLP)**: solo números, sin puntos ni $ (por ejemplo 9990).", "Toca **Guardar cambios**."] },
      "Quien ya tenga el producto en el carrito paga el precio nuevo al pagar.",
      "La tienda no tiene cupones de descuento: para una oferta, baja el precio del producto y después vuelve a subirlo.",
    ],
  },
  {
    id: "stock",
    seccion: "productos",
    titulo: "Stock: unidades disponibles y productos agotados",
    palabras: ["stock", "inventario", "agotado", "sin stock", "disponible", "unidades", "cantidad", "reponer", "vendidos", "quedan"],
    contenido: [
      "**Disponible** es cuántas unidades puedes vender. Baja solo cada vez que alguien compra; cuando llega a 0, el producto aparece agotado y no se puede comprar.",
      { pasos: ["Para reponer: **Productos → Editar**.", "Cambia **Disponible** por las unidades que tienes ahora.", "Toca **Guardar cambios**."] },
      "**Vendidos** cuenta lo vendido desde la última vez que cambiaste «Disponible» (al cambiarlo vuelve a 0).",
      "Si anulas un pedido, sus unidades vuelven solas al stock.",
    ],
  },
  {
    id: "fotos-producto",
    seccion: "productos",
    titulo: "Cambiar, agregar u ordenar las fotos de un producto",
    palabras: ["foto", "imagen", "fotos", "cambiar foto", "foto principal", "ordenar fotos", "borrar foto", "quitar foto", "sacar foto", "eliminar foto", "quitar una foto"],
    contenido: [
      "En **Productos → Editar**, en el recuadro **Fotos** (hasta 20 por producto):",
      { pasos: ["**Agregar fotos**: puedes elegir varias a la vez. Se recortan cuadradas y se achican solas.", "La primera es la **Principal**: la que se ve en la tienda y en el carrito.", "Con las flechas ◀ ▶ cambias el orden y con ✕ quitas la foto que está seleccionada.", "Toca **Guardar cambios**."] },
      "Estas fotos son la galería del producto. Las de **cada color** están más abajo, en **Colores**: quitar una foto de arriba no cambia las de los colores.",
      "Consejo: fotos con buena luz natural y fondo simple se ven mejor.",
    ],
  },
  {
    id: "destacados",
    seccion: "productos",
    titulo: "Mostrar un producto en «Productos destacados» del inicio",
    palabras: ["destacado", "inicio", "portada", "home", "resaltar", "principal"],
    contenido: [
      "En **Productos → Editar**, marca **Mostrar en «Productos destacados» del inicio** y toca **Guardar cambios**.",
      "Si marcas más de los que caben, en el inicio se ven los más recientes. Arriba de la lista de productos dice cuántos destacados tienes.",
    ],
  },
  {
    id: "video-producto",
    seccion: "productos",
    titulo: "Agregar un video de YouTube a un producto",
    palabras: ["video", "youtube", "short", "reel", "grabación"],
    contenido: [
      { pasos: ["Sube el video a YouTube (puede ser un Short o «no listado»).", "En YouTube toca **Compartir → Copiar enlace**.", "En **Productos → Editar**, pégalo en **Video (opcional)** y toca **Guardar cambios**."] },
      "Para quitarlo, deja el campo vacío y guarda.",
    ],
  },
  {
    id: "colores-producto",
    seccion: "productos",
    titulo: "Agregar colores (o modelos) a un producto",
    palabras: ["colores", "color", "variantes", "modelos", "tonos", "miniaturas", "cuadrito", "cuadrito de color", "muestra de tela", "textura", "cambiar cuadrito", "ovillos", "lanas de colores", "agregar color", "cuántas fotos", "nuevo producto por color"],
    contenido: [
      "Un mismo producto puede venir en varios colores. En vez de crear un producto por cada color, tienes **un solo producto** y adentro sus colores, cada uno con **su foto y sus unidades**. En la tienda, el cliente toca la miniatura del color y la foto grande cambia. Sirve para cualquier categoría.",
      { pasos: ["Ve a **Productos** y toca **Editar** en el producto que ya existe (o crea uno con **+ Nuevo producto**).", "Abajo, en **Colores**, toca **+ Agregar colores** y elige las fotos (puedes elegir varias a la vez; **una foto por color**).", "Escribe el **nombre** de cada color (por ejemplo «Naranjo» o «Gris y blanco»).", "Escribe las **unidades** de cada color (vacío = sin límite).", "Ordénalos con ↑ ↓: el primero es el que aparece elegido al abrir la ficha.", "Toca **Guardar cambios** y espera a que suban las fotos."] },
      { nota: "Para ahorrar tiempo: si antes de subir las fotos le pones al archivo el nombre del color (por ejemplo «Azul rey.jpg»), el nombre ya aparece escrito." },
      "**Cambiar foto** reemplaza la foto grande de ese color sin perder sus unidades. Si el cuadrito es una muestra de tela que venía con el sitio, se mantiene; si no, el cuadrito pasa a ser la foto nueva, achicada.",
      "**Cambiar cuadrito** cambia solo el cuadrito de color que se toca en la tienda (por ejemplo, una foto de cerca de la tela), sin tocar la foto grande.",
      "**Quitar** lo saca de la tienda al guardar (los pedidos que ya lo tenían no se pierden).",
      "En **Se llama en la tienda** eliges si la ficha dice «Color» o «Modelo» (por ejemplo, para un peluche que cambia de diseño).",
      "Puedes agregar **hasta 100 colores por producto**. Si el producto viene en un solo color, no agregues ninguno: se vende como siempre.",
    ],
  },
  {
    id: "colores-stock",
    seccion: "productos",
    titulo: "Unidades y agotados por color",
    palabras: ["stock por color", "agotado un color", "se acabó un color", "reponer color", "unidades por color", "quitar color", "quedan pocos", "color tachado"],
    contenido: [
      "Con colores, las unidades se escriben **en cada color**. En la lista de productos, «disponibles» muestra la suma de todos.",
      { pasos: ["**Vacío**: «Disponible», sin límite.", "**Un número**: «Disponible»; cuando quedan 3 o menos dice «¡Quedan 3!», «¡Quedan 2!» o «¡Queda 1!».", "**0**: el color aparece **tachado**, dice «Agotado» y no se puede elegir. Los demás colores se siguen vendiendo."] },
      "Cada venta descuenta **solo del color vendido** y, si anulas el pedido, las unidades vuelven a ese mismo color. Para reponer, cambia sus unidades y toca **Guardar cambios**.",
      "En el carrito, el pago, el correo y los **Pedidos** aparece el producto con su color (por ejemplo «Gatito · Naranjo»), para que sepas cuál enviar.",
    ],
  },
  {
    id: "colores-tienda",
    seccion: "productos",
    titulo: "Cómo ve los colores el cliente",
    palabras: ["ver los colores", "ver más colores", "muchos colores", "cuántos colores se ven", "elige tu color", "ficha con colores", "color 1"],
    contenido: [
      "En la tienda, un producto con colores se ve como **una sola tarjeta con circulitos de colores** o como **una tarjeta por color**, según lo que elijas en **Productos → Cómo se ven en la tienda los productos con colores**. En la ficha aparece **Elige tu color**.",
      "Al tocar una miniatura cambian la foto grande, el nombre del color y la disponibilidad. Con la **lupa** (o tocando la foto) se ve en pantalla completa y se puede acercar.",
      "Si hay muchos colores, se muestran los primeros **24 en computador** y **15 en celular**; el resto aparece con el botón **Ver los N colores**. El número es el total de colores cargados: si ves más de los que esperabas, revisa en **Editar → Colores** si hay fotos repetidas.",
      "No se puede agregar al carrito sin un color elegido.",
    ],
  },
  {
    id: "subcategorias",
    seccion: "categorias",
    titulo: "Crear subcategorías (por ejemplo, microfibra y algodón)",
    palabras: ["subcategoría", "subcategorias", "sub categoría", "dividir categoría", "filtro", "filtros", "botones de filtro", "tipos de producto", "material", "tamaños", "tallas", "microfibra", "algodón"],
    requiere: '[data-tab="categorias"]:not([hidden])',
    contenido: [
      "Una categoría puede tener **subcategorías**. En la tienda aparecen como botones arriba de los productos, por ejemplo **Todos · Microfibra · Algodón**, y cada una tiene su propia dirección para compartir (por ejemplo en Instagram).",
      { pasos: ["Ve a **Categorías** y toca **Editar** en la categoría.", "Abajo, en **Subcategorías**, toca **+ Agregar subcategoría** y escribe su nombre. Ordénalas con ↑ ↓.", "Toca **Guardar cambios**.", "Ve a **Productos → Editar** en cada producto y elige su **Subcategoría**."] },
      "Puedes tener hasta **12 subcategorías** por categoría. Las categorías sin subcategorías se ven igual que siempre.",
      "Si quitas una subcategoría que tiene productos, esos productos quedan **sin subcategoría** y se siguen viendo en «Todos».",
      { nota: "Cambiar el nombre de una subcategoría no cambia su dirección, así que los enlaces que ya compartiste siguen funcionando." },
    ],
  },
  {
    id: "fotos-preparadas",
    seccion: "productos",
    titulo: "Usar las fotos de colores y tamaños que te preparamos",
    palabras: ["fotos preparadas", "usar las fotos", "fotos de colores", "fotos por tamaño", "fotos de tamaños", "no cambia la foto", "la foto no cambia", "foto no cambia al elegir color", "al elegir color no cambia", "fotos nuevas", "fotos del sitio"],
    requiere: '[data-tab="productos"]:not([hidden])',
    contenido: [
      "Cuando te preparamos fotos por color (por ejemplo, una almohada en cada color) o por tamaño (cada color en cada tamaño), aparece un aviso amarillo **«Hay N fotos preparadas»**.",
      { pasos: ["Ve a **Productos**.", "Toca **Usar las fotos preparadas** en el aviso de arriba (pone las de todos los productos) o, dentro de **Editar → Colores**, el del producto que quieras.", "Listo: en unos segundos, al tocar un color o un tamaño en la tienda se ve su foto."] },
      "No cambia tus **unidades**, **nombres**, **precios** ni las **fotos que tú subiste**: solo pone las preparadas donde todavía no había una foto tuya.",
      { nota: "Si estás editando los colores de un producto, primero toca **Guardar cambios** y después usa las fotos preparadas." },
    ],
  },
  {
    id: "productos-preparados",
    seccion: "productos",
    titulo: "Agregar productos nuevos que te preparamos",
    palabras: ["productos preparados", "productos nuevos", "agregar a la tienda", "no aparece el producto nuevo", "producto nuevo no aparece", "aviso amarillo productos"],
    requiere: '[data-tab="productos"]:not([hidden])',
    contenido: [
      "Cuando te preparamos productos nuevos (con sus fotos y colores), aparece un aviso amarillo **«Hay N productos nuevos preparados»** con sus nombres.",
      { pasos: ["Ve a **Productos**.", "Toca **Agregar a la tienda** en el aviso.", "Revisa el **precio** y las **unidades** de cada producto nuevo y ajústalos con **Editar** si hace falta."] },
      "Tus otros productos no cambian. Si no los quieres, toca **No agregar** y el aviso no vuelve a aparecer para esos productos.",
    ],
  },
  {
    id: "opciones-producto",
    seccion: "productos",
    titulo: "Tamaños u otras opciones dentro de un producto (con su precio y sus unidades)",
    palabras: ["tamaño", "tamaños", "talla", "tallas", "mini", "mediano", "xl", "opciones", "opción", "variante", "medida", "precio por tamaño", "unidades por tamaño", "stock por tamaño"],
    requiere: '[data-tab="productos"]:not([hidden])',
    contenido: [
      "Un producto puede tener **opciones**, por ejemplo **Mini · Mediano · XL**. En la ficha, el cliente elige primero el tamaño (el precio cambia si cada uno cuesta distinto) y después el color.",
      { pasos: ["Ve a **Productos → Editar**.", "Abajo, en **Tamaños u otras opciones**, toca **+ Agregar opción** y escribe su nombre.", "Si ese tamaño cuesta distinto, escribe su **precio**; vacío = el precio del producto.", "Con colores, toca **Unidades y fotos por color** y escribe cuántas quedan de ese tamaño en cada color. Desmarca los colores en que no viene.", "Toca **Guardar cambios**."] },
      "Las unidades van **por combinación**: «3 XL en verde agua» y «0 Mini en verde agua» son independientes. Vacío = sin límite; **0 = agotado**. Cada venta descuenta solo de esa combinación y, si anulas el pedido, vuelve ahí.",
      "En **Se llama en la tienda** puedes cambiar «Tamaño» por otra palabra (por ejemplo «Material»). En las listas, si los tamaños tienen distinto precio, se ve «Desde $…».",
      { nota: "Si agregas colores nuevos, primero toca Guardar cambios y después carga sus unidades en cada opción." },
    ],
  },
  {
    id: "fotos-opcion",
    seccion: "productos",
    titulo: "Una foto distinta para cada tamaño (y para cada color en ese tamaño)",
    palabras: ["foto por tamaño", "foto por talla", "foto del tamaño", "foto de la talla", "otra foto", "modelo", "niña", "mujer", "foto distinta", "cambiar foto al elegir", "foto por opción"],
    requiere: '[data-tab="productos"]:not([hidden])',
    contenido: [
      "Cada tamaño puede mostrar **su propia foto** al elegirlo. Por ejemplo: en **XL** una mujer y en **S** una niña.",
      { pasos: ["Ve a **Productos → Editar** y baja a **Tamaños u otras opciones**.", "En el tamaño que quieras, toca **Foto** y elige la foto.", "Si además quieres una foto de cada color en ese tamaño (la scrunchie roja en la niña), toca **Unidades y fotos por color** y, en cada color, toca **Foto**.", "Toca **Guardar cambios**."] },
      "En la tienda: al tocar un tamaño se ve su foto. Al tocar un color se ve la foto de ese color **en ese tamaño**; si no le pusiste una, se ve la foto normal del color.",
      "Para cambiar una foto toca **Cambiar foto**; para quitarla, **Quitar foto** (o **×** en un color).",
      { nota: "No es obligatorio llenar todas: pon solo las que tengas. Las que falten usan la foto del color." },
    ],
  },
  {
    id: "colores-vista-tienda",
    seccion: "productos",
    titulo: "Elegir cómo se ven los colores en la tienda (una tarjeta o una por color)",
    palabras: ["tarjeta por color", "una tarjeta por color", "circulitos", "muestras de color", "se ve vacío", "se ve solo", "categoría vacía", "pocos productos", "cómo se ven los colores", "vista de la tienda"],
    requiere: '[data-tab="productos"]:not([hidden])',
    contenido: [
      "Los productos con colores se pueden mostrar de dos formas en la tienda:",
      { pasos: ["**Una tarjeta por producto**: bajo la foto aparecen circulitos con los colores (y «+N» si hay más). Al pasar el mouse o tocar un circulito, la foto cambia a ese color.", "**Una tarjeta por color**: cada color es su propia tarjeta («Producto · Color»), se puede agregar al carrito directo y abre la ficha con ese color elegido. Sirve para que una categoría con pocos productos no se vea vacía."] },
      "Para cambiarlo:",
      { pasos: ["Ve a **Productos**.", "Abre **Cómo se ven en la tienda los productos con colores**.", "Elige una opción para **la página de cada categoría** y otra para **toda la tienda, el inicio y «También te puede gustar»**.", "Toca **Guardar**. La tienda se actualiza en menos de un minuto."] },
      "Los productos sin colores se ven siempre igual, con una sola tarjeta.",
      { nota: "En toda la tienda conviene «Una tarjeta por producto»: con muchos colores, «Una tarjeta por color» hace la lista muy larga." },
    ],
  },
  {
    id: "colores-consejos",
    seccion: "productos",
    titulo: "Consejos para las fotos y nombres de los colores",
    palabras: ["fotos de colores", "foto con letras", "texto del proveedor", "etiqueta del proveedor", "nombre del color", "productos repetidos por color", "unir productos"],
    contenido: [
      { pasos: ["Saca las fotos de un producto con **la misma luz, el mismo fondo y el mismo encuadre**, así los colores se comparan fácil.", "Usa fotos **sin textos ni etiquetas del proveedor**. Si una foto los trae, recórtala antes de subirla.", "Escribe los nombres con **mayúscula inicial** y sin faltas: se muestran tal cual.", "Evita nombres que se confundan (por ejemplo «Blanco y gris» y «Gris y blanco»); mejor usa el color que predomina."] },
      { nota: "Si antes tenías **un producto por cada color**, pasa todos los colores a uno solo y después elimina los productos que sobran, para que no se vean repetidos en la tienda." },
    ],
  },
  {
    id: "ficha-ajustes",
    seccion: "productos",
    titulo: "Cómo se ve la ficha del producto (miniaturas y partes opcionales)",
    palabras: ["ficha", "miniatura", "acercamiento", "foto completa", "textura", "lupa", "zoom", "disponible", "ocultar", "quitar etiqueta", "recuadros"],
    contenido: [
      "En **Productos**, abre **Cómo se ve la ficha del producto**:",
      { pasos: ["**Miniaturas de los colores**: **Foto completa** (se ve el producto entero) o **Acercamiento** (de cerca, para ver la textura).", "**Mostrar en la ficha**: marca o desmarca la categoría, «Disponible», cuántos colores hay, la lupa y los recuadros de envío y pago.", "Toca **Guardar**."] },
      "Vale para toda la tienda. Con **Acercamiento**, en cada producto puedes elegir el punto que se ve de cerca: **Editar → Colores → Ajustar el acercamiento de las miniaturas** y toca en la foto (al lado ves cómo queda; vale para todos los colores de ese producto).",
      "Con **Foto completa**, el ajuste de acercamiento no cambia nada.",
    ],
  },
  {
    id: "producto-digital",
    seccion: "productos",
    titulo: "Cursos y patrones (productos digitales)",
    palabras: ["curso", "patrón", "pdf", "digital", "descargable", "online"],
    contenido: [
      "Al crear o editar el producto, en **Tipo** elige **Digital (curso o patrón por correo)**.",
      "Los productos digitales no pagan despacho y no piden dirección.",
    ],
  },
  {
    id: "eliminar-producto",
    seccion: "productos",
    titulo: "Quitar un producto de la tienda",
    palabras: ["eliminar", "borrar producto", "sacar producto", "saco producto", "quitar producto", "ocultar producto", "descontinuar"],
    contenido: [
      "En **Productos**, toca **Eliminar** en el producto y confirma. Deja de verse en la tienda y se borran sus fotos. Los pedidos que ya se hicieron no se pierden.",
      { nota: "No se puede deshacer. Si solo se te acabó, mejor deja «Disponible» en 0: queda como agotado y no pierdes las fotos." },
    ],
  },
  {
    id: "buscar-producto",
    seccion: "productos",
    titulo: "Encontrar un producto en la lista",
    palabras: ["buscar", "filtrar", "encontrar", "lista de productos"],
    contenido: ["En **Productos**, escribe parte del nombre en **Buscar** o elige una **Categoría** para ver solo esa."],
  },

  // ───────────── categorías ─────────────
  {
    id: "editar-categoria",
    seccion: "categorias",
    titulo: "Cambiar el nombre, la foto o el texto de una categoría",
    palabras: ["categoría", "renombrar", "foto categoría", "menú", "nombre corto"],
    contenido: [
      { pasos: ["Ve a **Categorías** y toca **Editar**.", "Cambia el nombre, el nombre corto del menú, la bajada, el texto o la foto.", "Guarda."] },
      "Se actualiza en el menú, el inicio y la tienda en unos segundos.",
    ],
  },
  {
    id: "texto-categoria",
    seccion: "categorias",
    titulo: "Escribir el texto de una categoría (y cómo la describe Google)",
    palabras: ["texto categoría", "descripción categoría", "seo", "google", "posicionamiento", "aparecer en google", "espacio en blanco", "se ve vacío", "texto largo", "descripción larga"],
    contenido: [
      "Cada categoría puede tener un texto propio. Se muestra en la página de esa categoría de la tienda (el lugar depende del diseño de tu sitio: arriba, junto o debajo de los productos), y Google usa el comienzo para describirla en los resultados de búsqueda. Si lo dejas vacío, no se ve nada.",
      { pasos: ["Ve a **Categorías** y toca **Editar** en la categoría.", "Escribe en **Texto de la categoría**. Puedes usar varios párrafos.", "Toca **Guardar cambios**. Se ve en la tienda en unos segundos."] },
      "Consejos para que ayude a vender y a aparecer en Google:",
      { pasos: ["Parte con qué es y para qué sirve, con las palabras que la gente busca. Ejemplo: «Fundas de almohada de satín que reducen el frizz y el quiebre mientras duermes».", "Después cuenta los beneficios, los cuidados y los tamaños.", "Escribe para personas, no repitas palabras de más. Los emojis se ven en la página, pero Google no los muestra."] },
      { nota: "La ficha de cada producto sigue teniendo su propia descripción: ahí va lo de ese producto. El texto general (por qué satín, cuidados) va mejor en la categoría, para no repetirlo en cada ficha." },
    ],
  },
  {
    id: "nueva-categoria",
    seccion: "categorias",
    titulo: "Crear o borrar una categoría",
    palabras: ["nueva categoría", "agregar categoría", "borrar categoría", "eliminar categoría"],
    contenido: [
      "En **Categorías**, toca **Nueva categoría** (puedes crear hasta 12 nuevas). Después asígnale productos desde **Productos → Editar → Categoría**.",
      "**Borrar** solo funciona si la categoría no tiene productos. Si tiene, el panel te dice cuántos: muévelos a otra categoría primero.",
    ],
  },

  // ───────────── portada ─────────────
  {
    id: "portada",
    seccion: "portada",
    titulo: "Cambiar las fotos grandes del inicio (portada)",
    palabras: ["carrusel", "banner", "slider", "diapositiva", "foto inicio", "portada"],
    requiere: '[data-tab="portada"]:not([hidden])',
    contenido: [
      { pasos: ["Ve a **Portada**.", "**+ Nueva diapositiva** agrega una foto con su título y botón; **Editar** la cambia; **Eliminar** la quita.", "Con **↑ ↓** cambias el orden."] },
      "Arriba eliges cada cuántos segundos avanzan solas y cómo se ven los botones. **Ver portada** muestra el resultado.",
    ],
  },
  {
    id: "portada-celular",
    seccion: "portada",
    titulo: "Usar otra foto de portada en el celular",
    palabras: ["celular", "teléfono", "móvil", "foto vertical", "portada celular", "banner celular", "se corta en el celular"],
    requiere: '[data-tab="portada"]:not([hidden])',
    contenido: [
      "Cada diapositiva puede tener una **foto para celular**: vertical o cuadrada, para que en el teléfono no se corte la persona o el producto.",
      { pasos: ["Ve a **Portada** y toca **Editar** en la diapositiva.", "Abajo de la foto, toca **Elegir foto para celular**.", "Toca **Guardar cambios**."] },
      "Si no eliges una, en el celular se usa la foto normal. **Quitar la foto para celular** vuelve a eso.",
      { nota: "Antes de guardar, mira cómo se ve en tu celular: según el diseño de tu sitio, el texto de la portada va encima de la foto o debajo. Si va encima, elige una foto con espacio libre donde caen los textos para que se lean bien." },
    ],
  },

  // ───────────── diseño y textos ─────────────
  {
    id: "colores",
    seccion: "sitio",
    titulo: "Cambiar colores y tipos de letra",
    palabras: ["color", "colores", "letra", "tipografía", "fuente", "diseño", "estilo"],
    requiere: '[data-tab="sitio"]:not([hidden])',
    contenido: [
      { pasos: ["Ve a **Diseño y textos**.", "Elige **Colores** o **Tipografías**.", "Cambia lo que quieras y toca **Guardar cambios**."] },
      "Si un texto va a quedar difícil de leer con esos colores, aparece un aviso (puedes guardar igual).",
    ],
  },
  {
    id: "textos",
    seccion: "sitio",
    titulo: "Cambiar los textos de la web",
    palabras: ["texto", "escribir", "nosotros", "preguntas frecuentes", "faq", "franja", "mensaje de arriba", "títulos", "redacción"],
    requiere: '[data-tab="sitio"]:not([hidden])',
    contenido: [
      { pasos: ["Ve a **Diseño y textos**.", "Elige la sección: franja superior, inicio, nosotros, preguntas frecuentes, etc.", "Cambia el texto y toca **Guardar cambios**."] },
      "Mientras editas ves una vista previa de cómo va quedando.",
    ],
  },
  {
    id: "formato-texto",
    seccion: "sitio",
    titulo: "Agrandar, poner en negrita o cambiar la letra de un texto",
    palabras: ["negrita", "bold", "grosor", "destacar", "tamaño", "más grande", "más chico", "agrandar", "achicar", "letra", "tipografía", "fuente", "título"],
    requiere: '[data-tab="sitio"]:not([hidden])',
    contenido: [
      { pasos: ["Ve a **Diseño y textos** y elige la sección.", "Bajo el texto, usa **A+** para agrandarlo y **A−** para achicarlo.", "Donde dice **Grosor del sitio** elige **Negrita** para destacarlo.", "En la otra lista elige otra letra, o **Letra del sitio** para que se vea como el resto.", "Toca **Guardar cambios**."] },
      "Puedes usar hasta 3 letras distintas en textos sueltos. Para cambiar la letra de todo el sitio, usa **Tipografías**.",
    ],
  },
  {
    id: "cortar-linea",
    seccion: "sitio",
    titulo: "Cortar la línea de un texto donde yo quiera",
    palabras: ["enter", "salto de línea", "dos líneas", "renglón", "cortar", "bajar", "párrafo", "separar"],
    requiere: '[data-tab="sitio"]:not([hidden])',
    contenido: [
      { pasos: ["Ve a **Diseño y textos** y elige la sección.", "En un texto largo, pon el cursor donde quieras cortar y presiona **Enter**.", "Toca **Guardar cambios**."] },
      "En el celular el texto se acomoda solo, porque la línea es más corta. Para quitar un corte, bórralo y vuelve a guardar.",
    ],
  },
  {
    id: "contacto-redes",
    seccion: "sitio",
    titulo: "Cambiar el WhatsApp, el correo o las redes sociales",
    palabras: ["whatsapp", "teléfono", "celular", "número", "instagram", "facebook", "tiktok", "redes", "correo de contacto", "horario"],
    requiere: '[data-tab="sitio"]:not([hidden])',
    contenido: [
      { pasos: ["Ve a **Diseño y textos → Contacto y redes**.", "Cambia el número, el correo, el horario o los enlaces de tus redes.", "Toca **Guardar cambios**."] },
      "Si dejas vacío el WhatsApp o una red, ese botón deja de mostrarse.",
    ],
  },
  {
    id: "deshacer-diseno",
    seccion: "sitio",
    titulo: "Me equivoqué en Diseño y textos: volver atrás",
    palabras: ["deshacer", "volver atrás", "original", "restaurar", "me equivoqué", "resetear"],
    requiere: '[data-tab="sitio"]:not([hidden])',
    contenido: ["En **Diseño y textos**, dentro de la sección que cambiaste, toca **Volver a lo original en esta sección**. Solo afecta a esa sección."],
  },

  // ───────────── pedidos ─────────────
  {
    id: "ver-pedidos",
    seccion: "pedidos",
    titulo: "Ver los pedidos y los datos del comprador",
    palabras: ["pedidos", "órdenes", "compras", "ventas", "quién compró", "dirección del cliente", "datos del cliente"],
    contenido: [
      "En **Pedidos** están las compras pagadas. Cada una muestra qué compró la persona, sus datos de contacto, la dirección o el retiro, y cómo pagó.",
      "Además te llega un correo con cada venta.",
    ],
  },
  {
    id: "marcar-enviado",
    seccion: "pedidos",
    titulo: "Marcar un pedido como enviado o entregado",
    palabras: ["enviado", "despachado", "entregado", "listo", "retirado", "envié", "courier"],
    contenido: [
      "Cuando despaches un pedido, toca **Marcar como enviado**. Si el cliente retira, toca **Marcar como entregado** cuando lo reciba.",
      "Así sabes qué falta, y el aviso «pedidos por despachar» del Resumen se actualiza.",
    ],
  },
  {
    id: "anular-pedido",
    seccion: "pedidos",
    titulo: "Anular un pedido",
    palabras: ["anular", "cancelar pedido", "pedido de prueba", "compra cancelada", "arrepentido"],
    contenido: [
      "Toca **Anular pedido** y confirma. El pedido deja de contar en las ventas, sus productos **vuelven al stock** y queda marcado «Anulado», con la fecha y quién lo anuló.",
      { nota: "Anular NO devuelve el dinero. Si el cliente pagó, el reembolso se hace aparte en tu cuenta del medio de pago." },
      "Si no te aparece el botón, tu usuario no tiene ese permiso: pídeselo a la persona dueña del panel (Seguridad → Usuarios).",
    ],
  },
  {
    id: "borrar-pedido",
    seccion: "pedidos",
    titulo: "Borrar un pedido",
    palabras: ["borrar pedido", "eliminar pedido", "limpiar pruebas", "quitar pedido"],
    contenido: [
      "Solo se pueden borrar pedidos **anulados**: primero **Anular pedido** y después **Borrar**. Sirve para limpiar compras de prueba.",
      { nota: "Borrar no se puede deshacer: el pedido desaparece de la lista." },
    ],
  },
  {
    id: "reembolso",
    seccion: "pedidos",
    titulo: "Devolverle el dinero a un cliente (reembolso)",
    palabras: ["devolver plata", "devolución", "reembolso", "reembolsar", "devolver dinero", "reintegro"],
    contenido: [
      "El reembolso no se hace desde el panel: se hace en tu cuenta del medio con que pagó el cliente (por ejemplo, Flow o Mercado Pago), buscando el pago y eligiendo devolverlo.",
      "Después, en **Pedidos**, anula el pedido para que no cuente en las ventas y los productos vuelvan al stock.",
    ],
  },
  {
    id: "no-pagados",
    seccion: "pedidos",
    titulo: "Pedidos que no aparecen o que no se pagaron",
    palabras: ["no pagado", "pendiente", "no aparece", "carrito abandonado", "intento de compra", "falló el pago"],
    contenido: [
      "La lista muestra solo los pedidos pagados. Marca **Ver también los no pagados** (arriba) para ver los intentos de compra que no terminaron de pagarse.",
      "Un pedido no pagado no se despacha: la persona no completó el pago.",
    ],
  },

  // ───────────── despacho ─────────────
  {
    id: "despacho-valores",
    seccion: "despacho",
    titulo: "Cambiar lo que cuesta el despacho",
    palabras: ["despacho", "envío", "costo de envío", "tarifa", "zona", "regiones", "santiago", "courier", "flete"],
    requiere: "[data-despacho-caja]",
    contenido: [
      { pasos: ["Ve a **Pedidos** y abre la caja **Despacho** (toca su título).", "Con **Cobrar el despacho según la zona** encendido, escribe el valor de cada zona.", "Abajo eliges qué comunas o regiones van en cada zona.", "Toca **Guardar cambios** al final de la caja."] },
      "Si lo apagas, todo el despacho queda «por pagar» al recibir. Los productos digitales nunca pagan despacho.",
    ],
  },
  {
    id: "despacho-gratis",
    seccion: "despacho",
    titulo: "Despacho gratis",
    palabras: ["gratis", "envío gratis", "sin costo", "promoción", "desde cierto monto"],
    requiere: "[data-despacho-caja]",
    contenido: ["En **Pedidos → Despacho**, en **Despacho gratis en compras desde**, escribe el monto mínimo. Para que una zona sea siempre gratis, pon 0 en su valor. Toca **Guardar cambios**."],
  },
  {
    id: "pagar-al-recibir",
    seccion: "despacho",
    titulo: "Pagar el despacho al recibir",
    palabras: ["al recibir", "por pagar", "contra entrega", "paga el cliente al courier", "pagar despacho después"],
    requiere: "[data-despacho-caja]",
    contenido: [
      "En **Pedidos → Despacho → Pagar el despacho al recibir**, marca las zonas donde el comprador puede elegir pagar el envío al recibirlo.",
      "En las zonas que no marques, el despacho se paga junto con la compra (por ejemplo, si el courier de esa zona lo exige pagado).",
    ],
  },
  {
    id: "retiro",
    seccion: "despacho",
    titulo: "Ofrecer retiro sin costo",
    palabras: ["retiro", "retirar", "punto de encuentro", "pasar a buscar", "entrega en persona", "dirección de retiro"],
    requiere: "[data-despacho-caja]",
    contenido: [
      { pasos: ["En **Pedidos → Despacho**, marca **Ofrecer retiro sin costo**.", "Elige el nombre que verá el cliente (por ejemplo «Retiro coordinado»).", "Escribe la comuna, la dirección o punto exacto y, si quieres, instrucciones.", "Toca **Guardar cambios**."] },
      "Con la casilla de mostrar la dirección solo en el correo marcada, en la tienda solo se ve la comuna y la dirección exacta le llega al comprador después de pagar.",
    ],
  },

  // ───────────── mensajes ─────────────
  {
    id: "mensajes",
    seccion: "mensajes",
    titulo: "Leer y responder los mensajes de contacto",
    palabras: ["mensaje", "consulta", "formulario", "contacto", "pregunta de cliente", "responder"],
    requiere: '[data-tab="mensajes"]:not([hidden])',
    contenido: [
      "En **Mensajes** está lo que te escriben desde el formulario de contacto. La burbuja con número en la pestaña indica los que faltan por responder.",
      { pasos: ["**Responder por correo** abre tu correo con la respuesta lista.", "Cuando contestes, toca **Marcar como respondido**.", "**Borrar** elimina el mensaje (no se puede deshacer)."] },
    ],
  },

  // ───────────── reseñas (v0.45) ─────────────
  {
    id: "resenas-como-funcionan",
    seccion: "resenas",
    modo: "tienda",
    titulo: "Cómo funcionan las reseñas",
    palabras: ["reseñas", "reseña", "opiniones", "opinión", "comentarios", "estrellas", "calificación", "valoración", "google estrellas", "compra verificada"],
    requiere: '[data-tab="resenas"]:not([hidden])',
    contenido: [
      "Las reseñas son de **compradores verificados**: solo puede opinar quien compró, con un enlace propio que le llega por correo.",
      { pasos: ["En **Pedidos**, cuando despachas un pedido y tocas **Marcar como enviado**, al comprador le llega un correo: «¿Qué te pareció tu compra?».", "La persona elige de 1 a 5 estrellas y escribe su opinión de cada producto que compró.", "Te llega un aviso por correo y la reseña aparece en **Reseñas** como **Por revisar**.", "**No se publica nada hasta que tú la apruebes.**"] },
      "Las aprobadas se ven en la ficha del producto, con las estrellas junto al precio y la lista de opiniones abajo. Google puede mostrar esas estrellas en los resultados de búsqueda.",
      "Mientras un producto no tenga ninguna reseña aprobada, en su ficha no aparece nada (ni estrellas ni «0 opiniones»): todo aparece solo con la primera que apruebes.",
      { nota: "En la tienda se publica solo el nombre que la persona eligió (por ejemplo «Ana P.»), nunca su correo ni su pedido." },
    ],
  },
  {
    id: "aprobar-resena",
    seccion: "resenas",
    titulo: "Aprobar, rechazar o eliminar una reseña",
    palabras: ["aprobar reseña", "publicar reseña", "rechazar reseña", "eliminar reseña", "borrar reseña", "despublicar", "hate", "insulto", "comentario ofensivo", "spam", "reseña mala", "reseña negativa"],
    requiere: '[data-tab="resenas"]:not([hidden])',
    contenido: [
      { pasos: ["Ve a **Reseñas**. La burbuja con número en la pestaña indica las que faltan por revisar.", "**Aprobar y publicar**: la reseña aparece en la ficha del producto en unos segundos.", "**Rechazar**: no se publica (queda guardada; la ves marcando «Ver también las aprobadas y rechazadas»).", "**Despublicar**: saca de la tienda una que ya estaba publicada.", "**Eliminar**: la borra para siempre."] },
      "Elimina o rechaza los insultos, el odio, el spam y las que traen datos personales (teléfonos, direcciones).",
      { nota: "Una queja real es mejor responderla que borrarla: una tienda con solo opiniones perfectas genera desconfianza, y una buena respuesta muestra que te importan tus clientes." },
    ],
  },
  {
    id: "responder-resena",
    seccion: "resenas",
    titulo: "Responder una reseña",
    palabras: ["responder reseña", "contestar reseña", "respuesta", "queja", "reclamo"],
    requiere: '[data-tab="resenas"]:not([hidden])',
    contenido: [
      { pasos: ["En **Reseñas**, toca **Responder** en la reseña.", "Escribe tu respuesta y toca **Guardar respuesta**.", "Se publica bajo la reseña como «Respuesta de» tu tienda (si la reseña está aprobada).", "Para quitarla, toca **Cambiar respuesta**, deja el texto vacío y guarda."] },
    ],
  },
  {
    id: "editar-resena",
    seccion: "resenas",
    modo: "servicios",
    titulo: "Corregir una reseña (faltas o negocio)",
    palabras: ["editar reseña", "corregir reseña", "falta de ortografía", "tilde", "agregar negocio", "cambiar nombre reseña"],
    requiere: '[data-tab="resenas"]:not([hidden])',
    contenido: [
      "Si el cliente escribió con faltas o no puso su negocio, lo corriges tú sin volver a pedirle nada.",
      { pasos: ["En **Reseñas**, toca **Editar** en la reseña.", "Corrige el nombre, el negocio o el texto.", "Toca **Guardar cambios**. Si estaba publicada, el sitio se actualiza en segundos."] },
      { nota: "Las estrellas no se pueden cambiar: son la opinión del cliente. Lo que escribió originalmente queda guardado como respaldo." },
    ],
  },
  {
    id: "pedir-resena",
    seccion: "resenas",
    modo: "tienda",
    titulo: "Pedir una reseña a mano (o volver a pedirla)",
    palabras: ["pedir reseña", "enviar reseña", "correo reseña", "no llegó el correo de reseña", "volver a pedir"],
    requiere: '[data-tab="resenas"]:not([hidden])',
    contenido: [
      "El correo para opinar sale solo, una vez, al marcar el pedido como enviado. Si el pedido se marcó antes de activar las reseñas, o la persona no encuentra el correo, puedes pedirla de nuevo:",
      { pasos: ["Ve a **Pedidos**.", "En el pedido (ya marcado como enviado), toca **Pedir reseña** o **Volver a pedir reseña**."] },
      { nota: "Pídela con moderación: un solo recordatorio basta. Que revise también la carpeta de spam o promociones." },
    ],
  },

  // ───────────── suscriptores ─────────────
  {
    id: "suscriptores",
    seccion: "suscriptores",
    titulo: "Ver, descargar o quitar suscriptores",
    palabras: ["suscriptores", "newsletter", "lista de correos", "csv", "excel", "darse de baja", "quitar de la lista"],
    contenido: [
      "En **Suscriptores** ves cuántas personas confirmaron su suscripción. **Descargar lista (CSV)** guarda un respaldo que se abre en Excel.",
      "Si alguien te pide no recibir más correos, búscalo en **Lista** y toca **Quitar**.",
    ],
  },
  {
    id: "boletin",
    seccion: "suscriptores",
    titulo: "Enviar un boletín (correo) a los suscriptores",
    palabras: ["boletín", "newsletter", "correo masivo", "mail", "novedades", "promoción por correo", "email"],
    requiere: "[data-boletines]:not([hidden])",
    contenido: [
      { pasos: ["En **Suscriptores → Boletines**, toca **Nuevo boletín**.", "Escribe el asunto y el texto; puedes agregar una foto.", "Toca **Enviarme una prueba** y revisa cómo te llega.", "Si está bien, toca **Enviar a …** (el número de suscriptores)."] },
      "Hay un máximo de correos de boletín por día. Si la lista es más grande, se envía hasta el máximo y al día siguiente aparece **Seguir enviando** para continuar.",
    ],
  },

  // ───────────── seguridad ─────────────
  {
    id: "doble-factor",
    seccion: "seguridad",
    titulo: "Activar el doble factor (código del celular)",
    palabras: ["doble factor", "2fa", "dos pasos", "autenticador", "google authenticator", "código", "qr", "verificación", "seguridad"],
    contenido: [
      { pasos: ["Instala en tu celular **Google Authenticator** o **Microsoft Authenticator** (gratis).", "En el panel ve a **Seguridad** y toca **Activar doble factor**.", "En la app toca **+** → **Escanear código QR** y apunta al QR de la pantalla (o escribe la clave que aparece bajo el QR).", "Escribe el número de 6 dígitos que muestra la app y toca **Confirmar y activar**.", "Guarda los **8 códigos de respaldo** que aparecen (anótalos en papel) y toca **Ya los guardé**."] },
      "Desde ahí, al entrar el panel te pide el código de la app además de tu contraseña.",
    ],
  },
  {
    id: "perdi-celular",
    seccion: "seguridad",
    titulo: "Perdí o cambié el celular (doble factor)",
    palabras: ["perdí el celular", "cambié de teléfono", "no tengo el código", "códigos de respaldo", "no puedo entrar", "robo", "app borrada"],
    contenido: [
      "**Si tienes tus códigos de respaldo:** al entrar, escribe uno en lugar del código de la app (cada uno sirve una vez). Ya dentro, en **Seguridad** desactiva el doble factor y vuelve a activarlo con el celular nuevo.",
      "**Si no tienes ni el celular ni los códigos:** pídele a la persona dueña del panel que te lo restablezca. Entrarás con tu misma contraseña y lo activas de nuevo. No pierdes nada.",
      { nota: "Antes de borrar la app o cambiar de celular, genera códigos nuevos o desactiva el doble factor mientras aún puedes entrar." },
    ],
  },
  {
    id: "cambiar-contrasena",
    seccion: "seguridad",
    titulo: "Cambiar mi contraseña",
    palabras: ["contraseña", "clave", "password", "cambiar clave", "nueva contraseña"],
    contenido: [
      { pasos: ["Ve a **Seguridad → Cambiar contraseña**.", "Escribe la actual, la nueva (mínimo 10 caracteres) y repítela.", "Toca **Cambiar contraseña**."] },
      "Usa una contraseña que no uses en otro lado.",
    ],
  },
  {
    id: "olvide-contrasena",
    seccion: "seguridad",
    titulo: "Olvidé mi contraseña",
    palabras: ["olvidé la clave", "no recuerdo la contraseña", "recuperar contraseña", "no puedo entrar", "bloqueado"],
    contenido: [
      "Por seguridad, el panel no envía la contraseña por correo. Pídele a la persona dueña del panel que te cree un acceso nuevo con un enlace de invitación. No pierdes nada de la tienda.",
      "Si se equivoca la contraseña muchas veces seguidas, el panel bloquea los intentos por un rato: espera unos minutos.",
    ],
  },
  {
    id: "invitar",
    seccion: "seguridad",
    titulo: "Darle acceso al panel a otra persona",
    palabras: ["invitar", "nuevo usuario", "dar acceso", "ayudante", "empleado", "compartir panel", "enlace de invitación"],
    soloDueno: true,
    contenido: [
      { pasos: ["En **Seguridad → Usuarios del panel → Invitar a alguien**, elige cuánto dura el enlace.", "Escribe tu contraseña y toca **Crear enlace**.", "Copia el enlace y mándaselo. Esa persona elige su propio usuario y contraseña."] },
      "El enlace sirve una sola vez y vence solo. Nunca compartas tu propia contraseña.",
    ],
  },
  {
    id: "permisos",
    seccion: "seguridad",
    titulo: "Permitir que otra persona anule y borre pedidos",
    palabras: ["permiso", "anular pedidos", "autorizar", "permisos de usuario"],
    soloDueno: true,
    contenido: ["En **Seguridad → Usuarios del panel**, marca **Puede anular y borrar pedidos** en la fila de esa persona. Se guarda solo."],
  },
  {
    id: "clave-construccion",
    seccion: "seguridad",
    titulo: "Permitir que otra persona abra y cierre la tienda",
    palabras: ["clave construcción", "código construcción", "modo construcción", "quién puede abrir", "registro", "historial", "quién cerró la tienda", "abrir tienda", "cerrar tienda", "permiso construcción", "autorizar"],
    soloDueno: true,
    contenido: [
      "Tú, como dueño del panel, abres y cierras la tienda sin clave. Otra persona del panel solo puede hacerlo con su propia clave, que crea usando un código que le das tú.",
      { pasos: ["Ve a **Seguridad → Abrir y cerrar la tienda**.", "Elige cuánto dura el código, escribe tu contraseña (y el código de tu app, si tienes doble factor) y toca **Crear código**.", "Anota el código y dáselo en persona. Se muestra una sola vez.", "Esa persona lo escribe en **Resumen → Estado de la tienda** y crea su propia clave."] },
      "El código sirve **una sola vez** y vence solo. Si no lo usó, puedes **Anularlo** en **Códigos sin usar**.",
      "Para quitarle el permiso: en **Seguridad → Usuarios del panel**, toca **Quitar permiso de abrir la tienda** en su fila. Si olvidó su clave, quítale el permiso y dale un código nuevo.",
      "En su fila ves desde qué día y hora tiene el permiso y quién se lo dio. En **Seguridad → Abrir y cerrar la tienda → Registro** quedan, con día y hora, los códigos creados y anulados, a quién se le dio o quitó el permiso y quién abrió o cerró la tienda.",
    ],
  },
  {
    id: "activar-construccion",
    seccion: "resumen",
    titulo: "Usar el código para abrir y cerrar la tienda",
    palabras: ["código", "me dieron un código", "activar", "crear mi clave", "clave construcción", "abrir tienda", "cerrar tienda", "olvidé mi clave"],
    requiere: "[data-construccion]",
    contenido: [
      { pasos: ["Ve a **Resumen → Estado de la tienda**.", "Abre **¿El dueño del panel te dio un código…?**.", "Escribe el código, crea tu clave (mínimo 8 caracteres), repítela y toca **Activar**."] },
      "Desde ahí, para abrir o cerrar la tienda escribe **tu clave** y toca el botón. El código ya no sirve: era de un solo uso.",
      "Si te equivocas 5 veces, espera 15 minutos. Si olvidaste tu clave, pídele al dueño del panel un código nuevo.",
    ],
  },
  {
    id: "restablecer-2fa",
    seccion: "seguridad",
    titulo: "Restablecer el doble factor de otra persona",
    palabras: ["restablecer", "resetear doble factor", "perdió el celular", "no puede entrar", "quitar doble factor"],
    soloDueno: true,
    contenido: [
      "Si alguien de tu equipo perdió el celular y sus códigos de respaldo: en **Seguridad → Usuarios del panel**, toca **Restablecer doble factor** en su fila y confirma.",
      "Se le cierra la sesión; vuelve a entrar con su misma contraseña y activa el doble factor de nuevo. Su usuario y permisos quedan igual.",
    ],
  },
  {
    id: "quitar-acceso",
    seccion: "seguridad",
    titulo: "Quitarle el acceso al panel a alguien",
    palabras: ["quitar acceso", "eliminar usuario", "sacar usuario", "revocar", "despedir"],
    soloDueno: true,
    contenido: ["En **Seguridad → Usuarios del panel**, toca **Quitar acceso** en su fila. Su sesión se cierra en el acto. Lo que hizo en la tienda no se borra."],
  },
];

// ─────────────────────────── buscador ───────────────────────────

const VACIAS = new Set(
  "a al con como cual de del el en es esta este hacer hago la las lo los me mi mis no o para por puedo que quiero se si su sus te tengo tu un una uno y ya donde cuando".split(" ")
);

/** Minúsculas, sin tildes ni signos. "¿Cómo cambio el PRECIO?" → "como cambio el precio". */
export function normalizarAyuda(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim();
}

/** Raíz simple: quita plurales y algunas terminaciones para que "pedidos" = "pedido", "fotos" = "foto". */
function raiz(p: string): string {
  if (p.length > 4 && p.endsWith("es")) return p.slice(0, -2);
  if (p.length > 3 && p.endsWith("s")) return p.slice(0, -1);
  return p;
}

function distancia(a: string, b: string, tope: number): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let previa = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    let minimo = i;
    for (let j = 1; j <= b.length; j++) {
      fila[j] = Math.min(previa[j] + 1, fila[j - 1] + 1, previa[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      minimo = Math.min(minimo, fila[j]);
    }
    if (minimo > tope) return tope + 1;
    previa = fila;
  }
  return previa[b.length];
}

function textoPlano(b: BloqueAyuda): string {
  if (typeof b === "string") return b;
  if ("pasos" in b) return b.pasos.join(" ");
  return b.nota;
}

interface Indice {
  tema: TemaAyuda;
  campos: { palabras: string[]; peso: number }[];
}

const cacheIndices = new WeakMap<TemaAyuda[], Indice[]>();

function indexar(temas: TemaAyuda[]): Indice[] {
  const hecho = cacheIndices.get(temas);
  if (hecho) return hecho;
  const partir = (t: string) => normalizarAyuda(t).split(" ").filter(Boolean).map(raiz);
  const indices = temas.map((tema) => ({
    tema,
    campos: [
      { palabras: partir(tema.titulo), peso: 6 },
      { palabras: partir(tema.palabras.join(" ")), peso: 5 },
      { palabras: partir(SECCIONES_AYUDA[tema.seccion].nombre), peso: 2 },
      { palabras: partir(tema.contenido.map(textoPlano).join(" ").replace(/\*\*/g, "")), peso: 1 },
    ],
  }));
  cacheIndices.set(temas, indices);
  return indices;
}

function puntajePalabra(q: string, campo: string[]): number {
  let mejor = 0;
  for (const p of campo) {
    if (p === q) return 1;
    if (q.length >= 3 && p.startsWith(q)) mejor = Math.max(mejor, 0.85);
    else if (q.length >= 4) {
      const tope = q.length >= 9 ? 2 : 1;
      if (distancia(q, p, tope) <= tope) mejor = Math.max(mejor, 0.6);
    }
  }
  return mejor;
}

/**
 * Temas que responden la consulta, del más al menos parecido. Tolera tildes,
 * plurales y errores de tipeo ("stok", "contrasena"). Una consulta vacía
 * devuelve todos, en su orden.
 */
export function buscarAyuda(temas: TemaAyuda[], consulta: string): TemaAyuda[] {
  const todas = normalizarAyuda(consulta).split(" ").filter(Boolean);
  const palabras = todas.filter((p) => !VACIAS.has(p)).map(raiz);
  if (!palabras.length) return todas.length ? [] : temas.slice();
  const resultados: { tema: TemaAyuda; puntaje: number; orden: number }[] = [];
  indexar(temas).forEach(({ tema, campos }, orden) => {
    let puntaje = 0;
    let encontradas = 0;
    for (const q of palabras) {
      let mejor = 0;
      for (const c of campos) mejor = Math.max(mejor, puntajePalabra(q, c.palabras) * c.peso);
      if (mejor > 0) encontradas++;
      puntaje += mejor;
    }
    // Deben aparecer al menos la mitad de las palabras (redondeando hacia arriba).
    if (encontradas >= Math.ceil(palabras.length / 2) && puntaje > 0) {
      resultados.push({ tema, puntaje: puntaje * (encontradas / palabras.length), orden });
    }
  });
  resultados.sort((a, b) => b.puntaje - a.puntaje || a.orden - b.orden);
  // Fuera lo que queda muy lejos de la mejor respuesta (ruido de palabras comunes como "cambiar").
  const corte = (resultados[0]?.puntaje ?? 0) * 0.4;
  return resultados.filter((r) => r.puntaje >= corte).map((r) => r.tema);
}

/** Secciones de la ayuda que solo existen en una tienda (v0.49). */
const SECCIONES_SOLO_TIENDA = new Set<SeccionAyuda>(["productos", "categorias", "pedidos", "despacho", "suscriptores"]);

function adaptarBloque(b: BloqueAyuda, modo: ModoPanel): BloqueAyuda {
  if (typeof b === "string") return textoSegunModo(b, modo);
  if ("pasos" in b) return { pasos: b.pasos.map((x) => textoSegunModo(x, modo)) };
  return { nota: textoSegunModo(b.nota, modo) };
}

/**
 * Los temas que corresponden a un modo del panel, con el texto adaptado
 * (v0.49). En modo tienda devuelve los mismos de siempre, sin cambios.
 */
export function temasParaModo(temas: TemaAyuda[], modo: ModoPanel): TemaAyuda[] {
  return temas
    .filter((t) => (t.modo ?? modo) === modo)
    .filter((t) => modo === "tienda" || !SECCIONES_SOLO_TIENDA.has(t.seccion))
    .map((t) =>
      modo === "tienda"
        ? t
        : { ...t, titulo: textoSegunModo(t.titulo, modo), contenido: t.contenido.map((b) => adaptarBloque(b, modo)) }
    );
}

/** Nombre de una sección de la ayuda según el modo («Resumen y estado del sitio»). */
export function nombreSeccion(seccion: SeccionAyuda, modo: ModoPanel): string {
  return textoSegunModo(SECCIONES_AYUDA[seccion].nombre, modo);
}

