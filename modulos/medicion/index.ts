/**
 * Módulo medicion: aviso de cookies + herramientas de medición opcionales.
 * Cada sitio activa SOLO las que usa: Google Analytics 4, Microsoft Clarity
 * y el píxel de Meta.
 * Todo corre en el navegador; no hay variables nuevas en Cloudflare.
 */
export {
  CLAVE_DECISION,
  DIAS_DECISION,
  decisionVigente,
  leerDecision,
  guardarDecision,
  cuandoAcepte,
  iniciarAvisoCookies,
  type Decision,
} from "./consentimiento";
export {
  EVENTO_AGREGAR,
  EVENTO_INICIAR_COMPRA,
  EVENTO_COMPRA,
  EVENTO_SOLICITUD,
  EVENTO_CONTACTO,
  avisarSolicitud,
  avisarContacto,
  canalDeEnlace,
  escucharContactos,
  type CanalContacto,
  emitirAgregar,
  emitirIniciarCompra,
  avisarCompraConfirmada,
  escucharEventos,
  type EventoTienda,
  type ProductoMedido,
} from "./eventos";
export { iniciarPixelMeta, idPixelMetaValido, eventoParaMeta, type OpcionesPixelMeta } from "./pixel-meta";
export { iniciarClarity, idClarityValido, eventoParaClarity, type OpcionesClarity } from "./clarity";
export { iniciarGoogleAnalytics, idGoogleAnalyticsValido, eventoParaGoogle, type OpcionesGoogleAnalytics } from "./google-analytics";
