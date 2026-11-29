# Módulo: cotización

Formulario de presupuesto para un negocio a medida: valida, verifica anti-bot
(Turnstile), avisa por correo (Resend) y guarda un respaldo en KV. Pensado para
reusarse en cualquier rubro cambiando solo la **config**.

## Las 4 capas

| Capa | Archivo | Qué hace |
|---|---|---|
| Lógica (servidor) | `servidor.ts` | Procesa el envío y gestiona los respaldos (listar/marcar/eliminar). No conoce colores ni markup. |
| Endpoint | `endpoint.ts` | Envuelve la lógica como `onRequestPost` de Cloudflare Pages. |
| API de cliente | `cliente.ts` | `enviarCotizacion()` para el navegador: envía y devuelve `{ ok, message, fieldErrors }`. **Headless**. |
| UI por defecto | `ui-defecto/QuoteForm.astro` | Formulario mínimo opcional. Para un diseño propio, se ignora y se escribe uno nuevo llamando a `enviarCotizacion`. |

Un **rediseño** reescribe solo la capa 4. El motor (1–3) no se toca.

## Config (lo específico del rubro/sitio)

```ts
import type { ConfigCotizacion } from "nucleo-web/cotizacion";

export const configCotizacion: ConfigCotizacion = {
  nombreSitio: "Muebles Taller Crea",
  categorias: [
    { id: "cocinas", label: "Cocinas" },
    { id: "closets", label: "Closets" },
    { id: "dormitorios", label: "Dormitorios" },
    { id: "otros", label: "Otros muebles" },
  ],
  // opcionales:
  rutaPanel: "/admin/",
  retencionDias: 180,
  coloresCorreo: { acento: "#8B5E3C", fondo: "#FAF5EF" },
};
```

## Modo contacto ("Escríbenos")

El mismo motor sirve para el formulario de la página Contacto de una tienda:

```ts
export const configContacto: ConfigCotizacion = {
  nombreSitio: "Sasha Anette Tejidos",
  modo: "contacto", // el correo dice "Nuevo mensaje", no "presupuesto"
  categorias: [
    { id: "consulta", label: "Consulta por un producto" },
    { id: "a-medida", label: "Pedido a medida" },
    { id: "cursos", label: "Cursos" },
    { id: "otro", label: "Otro" },
  ],
};
```

- Endpoint: `functions/api/contacto.ts` → `crearEndpointCotizacion(configContacto)`.
  En el navegador: `enviarCotizacion(datos, { endpoint: "/api/contacto" })`.
- El aviso va a `ADMIN_NOTIFY_EMAIL` con **Reply-To = quien escribió**: al
  apretar Responder, la respuesta le llega directo a esa persona.
- Panel: `crearPanel({ ..., mensajes: configContacto })` + `functions/api/admin/mensajes.ts`
  (`panel.mensajes`) + `<PanelAdmin mensajes>` → pestaña **Mensajes**.

### Correo opcional (v0.50.2)

Para un formulario corto donde basta con un correo **o** un teléfono:

```ts
export const configContacto: ConfigCotizacion = {
  ...configCotizacion,
  modo: "contacto",
  correoOpcional: true,
};
```

- El correo puede venir vacío; si viene escrito, igual tiene que ser válido.
- Sin correo ni teléfono se rechaza con «Deja un correo o un teléfono para
  poder responderte.» (en el campo `email`).
- El aviso dice «No indicó» en el correo, sin botón ni Reply-To.
- En **Mensajes** del panel se ve «Sin correo» y el botón cambia a
  **Responder por WhatsApp** (un número de 9 dígitos se completa con 56).
- Sin la opción, todo sigue igual que antes: el correo es obligatorio.
- **QR para el celular (v0.50.4):** si el mensaje trae teléfono, el panel
  ofrece un QR que abre WhatsApp en el celular, en el chat con ese cliente,
  sin usar WhatsApp Web en el PC. Se dibuja en el panel (`core/qr.ts`):
  el número no sale a ningún servicio externo.
- Cada mensaje gasta un correo del cupo diario de Resend. Si el aviso no
  sale, el mensaje igual queda en el panel (marcado "No llegó por correo").

## Variables de entorno (Secrets en Cloudflare, nunca en el código)

| Variable | Para qué |
|---|---|
| `TURNSTILE_SECRET_KEY` | Verificar el anti-bot en el servidor. |
| `RESEND_API_KEY` | Enviar el aviso por correo. Sin ella: modo demo (no envía, no rompe). |
| `RESEND_FROM` | Remitente. Sin dominio propio, usa el de Resend. |
| `ADMIN_NOTIFY_EMAIL` | A dónde llega el aviso. |
| `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_SECONDS` | Tope de envíos por IP (opcional). |
| `REVIEWS_KV` | Almacén para el respaldo de solicitudes. |

## Montar el endpoint (en el sitio)

`functions/api/quote.ts`:

```ts
import { crearEndpointCotizacion } from "nucleo-web/cotizacion";
import { configCotizacion } from "../../src/config/cotizacion";

export const { onRequestPost } = crearEndpointCotizacion(configCotizacion);
```

## Usar desde el panel (lado lectura)

```ts
import {
  listarCotizaciones,
  marcarCotizacion,
  eliminarCotizacion,
  claveValida,
} from "nucleo-web/cotizacion";
```

`claveValida(clave)` protege contra borrar/marcar algo fuera de las cotizaciones.

## Seguridad

Este módulo mueve datos personales (nombre, correo, teléfono). Antes de publicar
en cada sitio, pasa el pentest (ver skill `pentest-strix-sitios-dinamicos`).
