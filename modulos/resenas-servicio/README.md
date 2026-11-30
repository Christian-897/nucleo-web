# Reseñas de servicio (v0.51)

Para negocios que venden servicios. Reseña solo a quien se le pidió, y nada
se publica sin aprobación.

1. En el panel, pestaña **Reseñas → Pedir una reseña**: cliente, correo
   (opcional) y proyecto. Se crea un enlace personal (un código por
   invitación, guardado en KV, vence a los 180 días). Con correo, se le
   manda; siempre se puede **copiar** para mandarlo por WhatsApp.
2. El enlace abre `/resena/?i=<id>&t=<código>`: estrellas, texto, nombre que
   se publica (sugiere «Camila R.»), negocio o cargo (opcional) y una casilla
   obligatoria: «Acepto que … publique mi reseña con este nombre, según su
   política de privacidad». Una reseña por enlace.
3. Queda **pendiente** y al negocio le llega un aviso por correo. Al cliente
   se le ofrece dejarla también en Google (si hay `enlaceGoogle`).
4. En **Reseñas** se aprueba, rechaza, despublica, responde o elimina. Cada
   cambio rearma `rserv:publicas`, el resumen que lee el sitio.
5. **Retiro**: no hay botón para el cliente. Lo pide por escrito (lo dice la
   política de privacidad) y en el panel se usa **Eliminar**: se borra la
   reseña y la invitación.

Se publica solo el nombre y el negocio que eligió el cliente, nunca el
correo ni el proyecto. Todo texto se inserta como texto.

Sin estrellas en Google desde el sitio: Google ignora las reseñas de un
negocio puestas en su propio sitio («self-serving»), así que no se agrega
`aggregateRating`. Las estrellas en Google vienen del Perfil de Empresa.

## En el sitio

```ts
// src/servidor/resenas.ts
import { crearResenasServicio, crearBordeResenasServicio } from "nucleo-web/resenas-servicio";
export const resenas = crearResenasServicio({ nombreSitio, urlPublica, enlaceGoogle: (env) => … });
export const bordeResenas = crearBordeResenasServicio(resenas, { rutas: ["/", "/resenas/", "/servicios/"] });

// src/servidor/panel.ts → crearPanel({ ..., resenasServicio: resenas })
// functions/_middleware.ts → [..., bordeResenas.onRequest]
```

```
functions/api/resenas.ts                 export const { onRequestGet, onRequestPost } = resenas.formulario;
functions/api/admin/resenas-servicio.ts  export const { onRequestGet, onRequestPost } = panel.resenasServicio;
src/pages/resena/index.astro             formulario (noindex) + iniciarResenaServicio (nucleo-web/resenas-servicio/cliente)
src/pages/admin/index.astro              <PanelAdmin … resenasServicio />
```

Marcas que llena el borde (todo nace con `hidden`):

```astro
<section data-rs-si hidden>…</section>          <!-- solo si hay alguna aprobada -->
<p data-rs-vacio>Pronto…</p>                    <!-- se quita si hay alguna -->
<figure data-rs="1" hidden>
  <p data-rs-campo="estrellas"></p>
  <blockquote data-rs-campo="texto"></blockquote>
  <strong data-rs-campo="nombre"></strong>
  <span data-rs-opcional="negocio" hidden><span data-rs-campo="negocio"></span></span>
  <span data-rs-campo="fecha"></span>          <!-- «noviembre 2026» -->
  <p data-rs-opcional="respuesta" hidden><span data-rs-campo="respuesta"></span></p>
</figure>
```

KV: `rserv:inv:<id>`, `rserv:r:<id>`, `rserv:publicas`, `rserv:limite:<ip>`.
