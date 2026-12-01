# Módulo: medicion

Aviso de cookies y herramientas de medición **opcionales**. Cada sitio activa
solo las que usa; un sitio sin medición no carga nada ni muestra aviso.

- **Google Analytics 4** (`<GoogleAnalytics />`, v0.46).
- **Píxel de Meta** para Facebook e Instagram (`<PixelMeta />`, v0.47).
- **Microsoft Clarity**: mapas de calor y grabaciones anónimas (`<Clarity />`, v0.48).
- Cada una es independiente: un sitio puede tener una, las dos o ninguna. El
  aviso (`<AvisoCookies />`) es uno solo para todas.

## Reglas que cumple

- **Nada se carga antes de "Aceptar".** Ni el script de Google ni cookies. Con
  "Rechazar" no se carga nada y la persona compra igual.
- "Aceptar" y "Rechazar" tienen **el mismo tamaño y peso**.
- La decisión dura **180 días** en ese navegador (`localStorage`,
  `nucleo:cookies`). Cualquier botón `[data-cookies-preferencias]` vuelve a
  abrir el aviso; si la persona rechaza después de aceptar, Analytics se apaga
  (`ga-disable-<ID>`) y se borran sus cookies `_ga*`.
- **Nunca se envían datos del comprador** (nombre, correo, teléfono,
  dirección). Solo producto (id, nombre, precio, cantidad), número de orden y
  monto.
- No necesita script en línea: funciona con una CSP estricta.

## Qué mide

| En la tienda | Google Analytics | Píxel de Meta | Quién lo emite |
|---|---|---|---|
| Cada página | `page_view` (lo hace Google solo) | `PageView` | — |
| Agregar al carrito | `add_to_cart` | `AddToCart` | `carrito/cliente` (`agregar`) |
| Ir a pagar (datos OK) | `begin_checkout` | `InitiateCheckout` | `compra/cliente` (`iniciarCompra`) |
| Compra pagada | `purchase` (`transaction_id`) | `Purchase` (`eventID` = orden) | la página `/pago/retorno` del sitio |

**Negocios de servicios (v0.52):**

| En el sitio | Google Analytics | Píxel de Meta | Clarity | Quién lo emite |
|---|---|---|---|---|
| Formulario enviado (pedir propuesta, contacto) | `generate_lead` (`form_name`) | `Lead` | `solicitud_<tipo>` | `cotizacion/cliente` (`enviarCotizacion(…, { medir: "propuesta" })`) o `avisarSolicitud(tipo)` |
| Clic en WhatsApp, teléfono o correo | `contact` (`method`) | `Contact` | `contacto_<canal>` | el aviso de cookies escucha todos los enlaces `wa.me`, `tel:` y `mailto:` |
| Pago en la página Pagar (pago-libre) | `purchase` | `Purchase` | `compra` | la página de retorno, con `avisarCompraConfirmada(orden, monto)` |

Solo viaja el tipo de formulario o el canal, nunca lo que escribió la persona.
Con `compacto` (v0.53) el aviso es una franja angosta de una línea (sin título, «Más información» lleva a la política). En un sitio de servicios, el aviso va con `negocio="servicios"` para que hable
del sitio y de los servicios, no de la tienda.

Clarity graba la visita completa y marca la sesión con `agregar_carrito`,
`ir_a_pagar` y `compra` (solo el nombre del evento), para filtrar grabaciones.

La compra lleva **qué productos se compraron** (v0.47.1): al ir a pagar, la
compra guarda en el navegador los productos (`nucleo:compra-en-curso`, 48 horas)
y `avisarCompraConfirmada()` los usa en la página de retorno y luego los borra.
Así Google muestra los artículos comprados y Meta los `content_ids` de la compra.
Se guarda aunque la persona haya rechazado las cookies (es almacenamiento local,
no se envía a nadie); solo se envía si aceptó.

El píxel **no** usa la "coincidencia avanzada": nunca recibe correo, teléfono ni
nombre del comprador.

El carrito y la compra emiten eventos en `window` (`nucleo:carrito-agregado`,
`nucleo:compra-iniciada`, `nucleo:compra-confirmada`) y además los dejan en una
cola de la página, así una herramienta que arranca después (al aceptar) igual
se entera. Las herramientas los leen con `escucharEventos()`.

## Montaje en un sitio

1. **Layout** (una vez, en todas las páginas públicas; NO en `/admin`):

   ```astro
   ---
   import AvisoCookies from "nucleo-web/medicion/AvisoCookies.astro";
   import GoogleAnalytics from "nucleo-web/medicion/GoogleAnalytics.astro";
   import PixelMeta from "nucleo-web/medicion/PixelMeta.astro";
   import Clarity from "nucleo-web/medicion/Clarity.astro";
   ---
   <GoogleAnalytics id={sitio.googleAnalytics} />   {/* sin id: no hace nada */}
   <PixelMeta id={sitio.pixelMeta} />               {/* 15 o 16 dígitos; sin id: nada */}
   <Clarity id={sitio.clarity} />                   {/* minúsculas y números; sin id: nada */}
   <AvisoCookies privacidad="/privacidad/" anuncios={Boolean(sitio.pixelMeta)} grabaciones={Boolean(sitio.clarity)} />
   ```

   Colores: variables `--cookies-fondo`, `--cookies-tinta`, `--cookies-acento`,
   `--cookies-acento-tinta`. Con `anuncios`, el texto por defecto menciona los
   anuncios en redes sociales.

2. **Pie**: un botón para cambiar la decisión (se muestra solo):

   ```html
   <button type="button" data-cookies-preferencias hidden>Preferencias de cookies</button>
   ```

3. **Página de retorno del pago**, cuando `/api/pago/estado` responde
   `estado: "pagada"`:

   ```ts
   import { avisarCompraConfirmada } from "nucleo-web/medicion";
   avisarCompraConfirmada(r.orden, r.monto); // una vez por orden, aunque recargue
   ```

4. **Panel**: `<PanelAdmin … googleAnalytics={sitio.googleAnalytics} pixelMeta={sitio.pixelMeta} clarity={sitio.clarity} />`.
   Muestra en Resumen el acceso a cada herramienta y activa sus temas de Ayuda
   («Ver las estadísticas en Google Analytics», «El píxel de Meta…» y «El aviso
   de cookies de la tienda»).

5. **CSP** (`public/_headers`), sumar:

   ```
   script-src  https://www.googletagmanager.com
   connect-src https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com
   img-src     https://*.google-analytics.com https://*.googletagmanager.com
   ```

   Con Clarity, además:

   ```
   script-src  https://www.clarity.ms https://*.clarity.ms
   connect-src https://*.clarity.ms https://c.bing.com
   img-src     https://*.clarity.ms https://c.bing.com
   ```

   Con el píxel de Meta, además:

   ```
   script-src  https://connect.facebook.net
   connect-src https://www.facebook.com
   img-src     https://www.facebook.com
   ```

6. **Política de privacidad**: agregar que el sitio usa cookies de medición
   (Google Analytics y/o el píxel de Meta), solo si la persona acepta, y que
   puede cambiar su decisión en «Preferencias de cookies».

No hay variables nuevas en Cloudflare: el ID de medición no es secreto.

## Píxel de Meta: el identificador

El cliente crea el píxel en su **Administrador de eventos** de Meta (Conectar
datos → Web → píxel). Meta le ofrece un código para pegar: **no se pega**, solo
se copia el identificador (el número de `fbq('init', '…')`, 15 o 16 dígitos)
y va en la configuración del sitio. No es secreto.

## Google Analytics: conseguir el ID y el acceso

La cuenta de Analytics la crea **el cliente, con su propia cuenta de Google**, e
invita a quien mantiene el sitio como **Administrador** (Administrar → Gestión
de accesos a la cuenta). El ID está en **Administrar → Flujos de datos → (el
flujo web) → ID de medición** y se ve como `G-ABC123XYZ9`.

## Comprobar que funciona

1. Abrir el sitio publicado en una ventana privada → aparece el aviso.
2. "Rechazar" → en la pestaña Red del navegador **no** debe aparecer
   `googletagmanager.com`.
3. "Preferencias de cookies" → "Aceptar" → aparece `gtag/js?id=G-…` y en
   Analytics → **Informes → Tiempo real** se ve la visita.
4. Agregar un producto: en Tiempo real aparece `add_to_cart`.

## Microsoft Clarity: el proyecto y el acceso

Lo crea quien mantiene el sitio en **clarity.microsoft.com** (se entra con
Google o Microsoft): **Nuevo proyecto** → nombre y URL → al ofrecer
instalación, elegir **instalar manualmente** y **no pegar el código**: solo
copiar el ID del proyecto (en **Configuración → Información general**, unas
10 letras y números) y ponerlo en la configuración del sitio. Revisar
**Configuración → Enmascaramiento**: «Equilibrado» o «Estricto». Para
entregarlo: **Configuración → Equipo → Agregar** con el correo del cliente y
rol **Administrador**.
