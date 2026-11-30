/**
 * RESEÑAS DE SERVICIO (v0.51).
 *
 * Para negocios que venden servicios (no productos): desde el panel se le
 * pide la reseña a un cliente al entregarle el trabajo. Le llega un enlace
 * personal (un código por invitación); lo que escribe queda PENDIENTE hasta
 * que se aprueba en el panel, donde también se rechaza, responde o elimina.
 * Las aprobadas se ven en el sitio (espacios fijos que llena el borde).
 *
 * El enlace sirve para escribir UNA reseña. Retirarla se pide por escrito
 * (lo dice la política de privacidad) y se hace con "Eliminar" en el panel:
 * se borra todo, la reseña y la invitación.
 */
export interface ConfigResenasServicio {
  /** Nombre del negocio (correos y "Respuesta de …"). */
  nombreSitio: string;
  /** Dirección pública del sitio, para el enlace. Ej: "https://novalisonline.cl". */
  urlPublica: string;
  /** Página del formulario. Por defecto "/resena/". */
  rutaFormulario?: string;
  /** Colores del correo. */
  coloresCorreo?: { acento?: string; fondo?: string };
  /** Remitente de respaldo si no hay RESEND_FROM. */
  remitentePorDefecto?: string;
  /** Días que sirve el enlace. Por defecto 180. */
  diasEnlace?: number;
  /**
   * Enlace para dejar la reseña también en Google (Perfil de Empresa). Puede
   * venir del panel: una función que lo lee. Vacío = no se ofrece.
   */
  enlaceGoogle?: string | ((env: import("../../core/tipos").EnvBase) => Promise<string> | string);
}

export const LIMITES_RESENA_SERVICIO = { texto: 1000, nombre: 40, negocio: 80, respuesta: 1000, proyecto: 120, cliente: 80 } as const;
/** Aprobadas que se guardan en el resumen público (las más nuevas). */
export const RESENAS_SERVICIO_VISIBLES = 24;
