# Módulo: contenido

Diseño y textos del sitio editables desde el panel (pestaña **Diseño y
textos**), sin reconstruir el sitio:

- **Colores**: libres, con aviso en vivo si un texto se va a leer mal
  (contraste WCAG). El aviso no bloquea: se puede guardar igual.
- **Tipografías**: de una lista elegida (`fuentes.ts`), con vista previa y
  combinaciones de un clic. Se sirven desde el propio sitio.
- **Tamaño, negrita y letra de cada texto** (v0.59 y v0.61): bajo cada campo de texto hay
  **A−**, **A+** (70 % a 150 %), el grosor y la lista de letras, con una muestra.
- **Cortes de línea** (v0.60): el Enter de un texto largo se respeta en
  pantallas anchas.
- **Textos, enlaces de contacto y fotos**: los que el sitio declare en su
  esquema.
- **Ubicación** (`tipo: "mapa"`): una dirección para el mapa de
  `nucleo-web/mapa`; `data-c-href` con ese campo arma "Cómo llegar".

Nada escrito en el panel se vuelve HTML o CSS: los textos se insertan
como texto, los colores solo pasan con formato `#rrggbb`, las tipografías
solo de la lista y las fotos solo `/img/…` o `/media/…`.

## Montaje en un sitio

```ts
// src/contenido.ts
import { crearContenidoEditable, crearBordeContenido, crearTemaCss, type Esquema } from "nucleo-web/contenido";

const esquema: Esquema = {
  grupos: [{ id: "colores", titulo: "Colores" }, { id: "inicio", titulo: "Inicio" }],
  campos: [
    { clave: "colores.acento", grupo: "colores", etiqueta: "Botones", tipo: "color", variable: "--c-acento" },
    { clave: "fuentes.titulo", grupo: "tipografias", etiqueta: "Títulos", tipo: "fuente", rol: "titulo", variable: "--fuente-titulo" },
    { clave: "inicio.titulo", grupo: "inicio", etiqueta: "Título", tipo: "texto", max: 60 },
  ],
};
export const fuenteContenido = crearContenidoEditable(esquema, valoresIniciales, {
  derivar: (v) => ({ "--c-acento-oscuro": oscurecer(v["colores.acento"], 0.15) }),
  contraste: [{ texto: "#ffffff", fondo: "colores.acento", minimo: 4.5, descripcion: "Texto de los botones" }],
});
export const bordeContenido = crearBordeContenido(fuenteContenido);
export const temaCss = crearTemaCss(fuenteContenido);
```

- `functions/_middleware.ts`: agregar `bordeContenido.onRequest`.
- `functions/tema.css.ts`: `export const { onRequestGet } = temaCss;`
- Panel: `crearPanel({ …, contenido: fuenteContenido })`, `<PanelAdmin … contenido />`,
  `functions/api/admin/contenido.ts` (`panel.contenido`) y
  `functions/api/admin/contenido-foto.ts` (`panel.contenidoFoto`).

### Marcas en las páginas

| Marca | Hace |
|---|---|
| `data-c="clave"` | reemplaza el texto (el elemento no debe tener otras etiquetas adentro) |
| `data-c-alt` / `data-c-content` | atributo `alt` / `content` |
| `data-c-src` | foto (`src`) |
| `data-c-href` | enlace según el tipo: url, correo, teléfono o WhatsApp |
| `data-c-si` | vacío → se quita el elemento; con valor → se muestra (varias claves: si alguna tiene valor) |
| `data-c-mapa` | en el mapa de `nucleo-web/mapa`: pone la dirección del mapa insertado (campo `tipo: "mapa"`) |
| `data-c-faq="faq"` | en el `<script type="application/ld+json">` de preguntas frecuentes |
| `data-c-redes=""` | en el `<script type="application/ld+json">` del negocio: pone en `sameAs` las redes cargadas en el panel (vacío = todos los campos `url` con `red`; o una lista de claves). Así Google une el sitio con sus redes |

### Cortes de línea en los párrafos (v0.60)

Si alguien presiona **Enter** en un campo `parrafo`, el borde pone `data-n` en
el elemento y `/tema.css` respeta el corte desde 640 px de ancho. En el celular
el texto se acomoda solo. El sitio no agrega nada.

- Para respetarlos también en el celular (por ejemplo, varios párrafos en un
  mismo campo), el sitio pone `white-space: pre-line` en ese texto.
- El ancho del recuadro lo decide el sitio: el panel no puede pasarlo. No lo
  dejes angosto en los textos editables. Lo que funciona: un `max-width`
  holgado (33em o más) con `text-wrap: balance`, que reparte parejo las líneas.

### Tipografías

Una vez por sitio se copian a `public/fuentes/` (solo letras latinas,
unos 1,6 MB en total; cada visitante descarga solo las elegidas):

```sh
# en una carpeta temporal
npm i @fontsource/caveat-brush @fontsource/pacifico … (los paquetes de fuentes.ts)
# desde el núcleo
npx tsx scripts/copiar-fuentes.ts <carpeta>/node_modules <sitio>/public/fuentes
```

**Al subir de versión el núcleo**, si la lista creció (ver el release), hay
que volver a copiar las tipografías al sitio con el mismo comando: el panel
ofrece toda la lista y una letra sin sus archivos se vería con la de respaldo.

Las tipografías iniciales del sitio siguen viniendo en su CSS; si se elige
otra, el borde agrega su hoja (`/fuentes/<id>/fuente.css`) y `/tema.css`.

### Tamaño, negrita y letra de un texto puntual (v0.59 y v0.61)

Funciona solo en cualquier elemento con `data-c`: **un sitio que ya monta el
contenido no tiene que cambiar nada**, basta con actualizar el núcleo.

- El borde pone `data-t="120"` y `data-f="lora"` en el elemento, y `/tema.css`
  trae las reglas que se usan. El tamaño es `zoom`: multiplica la medida que el
  diseño ya le dio a ese texto.
- La negrita es `data-g="700"` (y `400` para quitarla). Vale para el texto
  completo, no para palabras sueltas.
- En un párrafo solo se ofrecen letras con rol `texto`. Máximo 3 letras
  distintas en textos sueltos (`MAX_LETRAS_EXTRA`), para que no abra lento.
- `formato: false` en un campo quita los controles. Úsalo en textos que no se
  ven en la página: título y descripción para Google, `alt`, mensaje inicial
  de WhatsApp.

## Cómo se guarda

En KV (`contenido:valores`) se guardan **solo los valores cambiados**; al
leer se mezclan con los del sitio. "Volver a lo original" borra los de esa
sección. Los tamaños y letras de textos puntuales van aparte, en
`contenido:formatos`, y "Volver a lo original" también los borra. Las fotos subidas que dejan de usarse se borran.

## Límites

- El aviso de construcción y los correos usan los colores y datos de la
  configuración del sitio (no los editados).
- Crear secciones nuevas no: el sitio define qué es editable.
