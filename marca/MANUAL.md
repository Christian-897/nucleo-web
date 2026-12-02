# Novalis · Manual de marca

Versión 1 · diciembre 2026. Resumen visual en `lamina.png`.

Esta carpeta **no se publica** en el sitio: es la referencia para cualquier
pieza (web, redes, volantes, tarjetas, documentos). Lo que usa el sitio está en
`public/img/marca/` y en los íconos de `public/`.

## 1. Logotipo

**NOVΛLIS**, en mayúsculas, con la **Λ en azul**. La Λ es la V de la misma
tipografía invertida, sin barra: sugiere una flecha hacia arriba, un escudo o
una cima. Es el sello de la marca.

| Versión | Cuándo |
|---|---|
| Con eslogan (principal) | Siempre que haya espacio: sitio web, volantes, tarjetas, redes, presentaciones |
| Sin eslogan | Solo cuando no cabe el mínimo con eslogan (200 px / 50 mm) |
| Ícono Λ | Favicon, foto de perfil, app, avatar, sello (por tamaño, nunca lleva eslogan) |

Archivos en `logos/svg/` (vector, preferir siempre) y `logos/png/` (3×):

- `logo-claro-eslogan(.svg|-transparente.svg)`: fondo claro.
- `logo-oscuro-eslogan(.svg|-transparente.svg)`: fondo oscuro.
- `logo-claro.svg` / `logo-oscuro.svg`: sin eslogan, con margen.
- `web-logo-claro-eslogan.svg` / `web-logo-oscuro-eslogan.svg`: con eslogan y sin margen (cabecera del sitio; el margen lo pone el CSS).
- `web-logo-claro.svg` / `web-logo-oscuro.svg`: igual, sin eslogan.
- `icono-azul.svg` (principal), `icono-oscuro.svg`, `icono-claro.svg`: con esquinas redondeadas.
- `icono-azul-cuadrado.svg`: a sangre, para favicon y perfiles que recortan solos (círculo o esquinas).

## 2. Eslogan

**Diseño que destaca, seguridad real**

- Exactamente así: coma al medio, "seguridad" con minúscula, **sin punto final**.
- En cursiva y nunca más ancho que el nombre. Va centrado debajo.
- Al 82 % de opacidad del color del texto, para que quede en segundo plano.
- En textos corridos se puede escribir normal, sin cursiva.

## 3. Colores

| Nombre | HEX | RGB | Uso |
|---|---|---|---|
| Tinta | `#111111` | 17 17 17 | Letras sobre fondo claro, textos |
| Azul Λ (fondo claro) | `#1A73E8` | 26 115 232 | La Λ sobre claro, fondo del ícono, acentos puntuales |
| Azul Λ (fondo oscuro) | `#3B9BFF` | 59 155 255 | La Λ sobre oscuro (el azul anterior se apaga en negro) |
| Noche | `#0B0D12` | 11 13 18 | Fondos oscuros |
| Papel | `#F7F6F4` | 247 246 244 | Fondo del sitio |
| Blanco | `#FFFFFF` | 255 255 255 | Letras sobre oscuro, tarjetas |

El azul es un **acento**: solo la Λ y detalles mínimos. Si todo es azul, la Λ
deja de destacar.

## 4. Tipografía

- **Logotipo**: Montserrat Medium (500), mayúsculas, espaciado entre letras +10 %.
- **Eslogan**: Montserrat Medium Italic (500).
- **Sitio, documentos y piezas**: DM Sans (títulos y texto).

Montserrat y DM Sans son gratuitas (licencia OFL).

## 5. Espacio de respeto y tamaño mínimo

- Margen libre alrededor del logo = el **alto de la N**. Nada (texto, bordes,
  fotos) entra en ese margen.
- Sin eslogan: mínimo **100 px** de ancho en pantalla, **25 mm** impreso.
- Con eslogan: mínimo **200 px**, **50 mm** impreso. Más chico, usar la
  versión sin eslogan.
- Ícono: mínimo **16 px**.

## 6. Fondos

- Claro (blanco, papel, grises suaves): versión clara.
- Oscuro (noche, negro, fotos oscuras): versión oscura.
- Sobre foto: solo si la zona es lisa; si no, poner el logo en una franja o
  caja de color sólido.

## 7. Usos incorrectos

- Deformar (estirar o aplastar), inclinar o rotar.
- Cambiar los colores o poner la Λ de otro color que no sea el azul de marca.
- Poner el logo sobre el azul de marca (la Λ desaparece). Ahí va en blanco
  completo o se usa el ícono azul.
- Fondos recargados, sombras, contornos, degradados o efectos.
- Reescribir el logo con otra tipografía o con una A normal.
- Cambiar el texto, la puntuación o la posición del eslogan.

## 8. En el sitio web

| Dónde | Archivo |
|---|---|
| Cabecera | `public/img/marca/logo.svg` (con eslogan) |
| Versión blanca | `public/img/marca/logo-blanco.svg` (con eslogan) |
| Favicon | `public/favicon.ico`, `public/favicon.png` (ícono azul) |
| iPhone / accesos directos | `public/apple-touch-icon.png` |
| Panel, página en construcción | `public/img/marca/logo-192.png` (`SITIO.logo`) |
| Ficha de Google (JSON-LD) | `public/img/marca/logo-512.png` |

## 9. Regenerar los archivos

Todo sale de `generador/hacer.py`, con fontTools y las fuentes de esa misma
carpeta:

```bash
cd marca/generador
pip install fonttools brotli
python3 hacer.py
```

Si se cambia el eslogan o un color, se cambia **ahí** y se vuelven a generar
todas las versiones. No editar los SVG a mano.
