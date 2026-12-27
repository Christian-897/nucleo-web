import type { RedSocial } from "../contacto/index";
import type { RolFuente } from "./fuentes";

/**
 * Tipos de campo editable. Cada tipo tiene su propia validación y nunca se
 * convierte en HTML: texto con `html: false`, colores con formato hex
 * cerrado, fuentes de una lista cerrada, imágenes solo /media/ o /img/,
 * ubicaciones (tipo "mapa") reducidas a una dirección o coordenadas.
 */
export type TipoCampo = "texto" | "parrafo" | "color" | "fuente" | "imagen" | "url" | "email" | "telefono" | "mapa";

export interface Campo {
  /** Identificador estable: "portada.saludo", "faq.3.pregunta". */
  clave: string;
  /** Grupo del panel donde aparece. */
  grupo: string;
  etiqueta: string;
  tipo: TipoCampo;
  /** Texto de ayuda bajo el campo. */
  ayuda?: string;
  /** Largo máximo (texto, párrafo). Por defecto 120 y 1200. */
  max?: number;
  /** Puede quedar vacío: el espacio correspondiente se oculta en el sitio. */
  opcional?: boolean;
  /** Para fuentes: qué papel cumple (títulos, texto, firma). */
  rol?: RolFuente;
  /** Para colores y fuentes: la variable CSS que controla ("--c-acento"). */
  variable?: string;
  /** Para imágenes: proporción ancho/alto con que se recorta en el panel (vacío = la de la foto). */
  proporcion?: number;
  /** Para imágenes: ancho máximo en píxeles al subirla. Por defecto 1600. */
  anchoMaximo?: number;
  /** Para url: si es de una red social, solo se acepta un enlace de esa red (o @usuario). */
  red?: RedSocial;
  /** Para teléfono: cómo se arma el enlace ("whatsapp" usa wa.me, "tel" llama). */
  enlace?: "whatsapp" | "tel";
  /** Para whatsapp: clave del campo con el mensaje inicial. */
  mensajeDe?: string;
  /** Para mapa: acercamiento del mapa (3 a 20). Por defecto 16. */
  zoom?: number;
  /**
   * `false`: sin controles de tamaño y letra en el panel. Para textos que no
   * se ven en la página (título y descripción para Google, `alt`…).
   */
  formato?: false;
}

/** Tamaño ("120" = 120 %), grosor ("700" negrita, "400" sin negrita) y letra (id de la lista) de un texto puntual. */
export interface Formato {
  t?: string;
  g?: string;
  f?: string;
}
export type Formatos = Record<string, Formato>;

export interface Grupo {
  id: string;
  titulo: string;
  descripcion?: string;
  /** Área del panel (ej. «Páginas»). Los grupos con la misma área se muestran juntos bajo ese título. */
  area?: string;
}

export interface Esquema {
  grupos: Grupo[];
  campos: Campo[];
}

/** Valores por clave. Siempre texto (un color es "#d81b72", una fuente su id). */
export type Valores = Record<string, string>;

export interface AvisoColor {
  /** Claves de los colores involucrados. */
  campos: string[];
  mensaje: string;
  contraste: number;
  minimo: number;
}
