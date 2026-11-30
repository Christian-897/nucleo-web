/** Correos de las reseñas de servicio: la invitación al cliente y el aviso al negocio. */
import { escapeHtml } from "../../core/validar";
import type { ConfigResenasServicio } from "./config";

function marco(config: ConfigResenasServicio, cuerpo: string): string {
  const acento = config.coloresCorreo?.acento ?? "#111111";
  const fondo = config.coloresCorreo?.fondo ?? "#F7F6F4";
  return `<!doctype html><html lang="es"><body style="margin:0;background:${fondo};font-family:Arial,sans-serif;color:#222">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td><h1 style="margin:0 0 16px;font-size:22px;color:${acento}">${escapeHtml(config.nombreSitio)}</h1>
${cuerpo}</td></tr></table></td></tr></table></body></html>`;
}

export function correoInvitacionServicio(config: ConfigResenasServicio, d: { nombre: string; proyecto: string; enlace: string }): string {
  const acento = config.coloresCorreo?.acento ?? "#111111";
  const saludo = d.nombre ? `Hola, ${escapeHtml(d.nombre)}:` : "Hola:";
  return marco(
    config,
    `<p style="margin:0 0 12px">${saludo}</p>
<p style="margin:0 0 12px">Gracias por confiar en nosotros${d.proyecto ? ` para <strong>${escapeHtml(d.proyecto)}</strong>` : ""}. Nos ayudaría mucho saber cómo te fue:</p>
<p style="margin:0 0 20px"><a href="${escapeHtml(d.enlace)}" style="display:inline-block;background:${acento};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:8px">Dejar mi reseña</a></p>
<p style="margin:0 0 8px;font-size:13px;color:#6b6660">Toma un par de minutos. Revisamos cada reseña antes de publicarla.</p>
<p style="margin:0;font-size:13px;color:#6b6660">Este enlace es solo para ti; no lo compartas.</p>`
  );
}

export function correoAvisoServicio(config: ConfigResenasServicio, d: { nombre: string; negocio: string; proyecto: string; estrellas: number; texto: string }): string {
  return marco(
    config,
    `<p style="margin:0 0 12px"><strong>${escapeHtml(d.nombre)}</strong>${d.negocio ? ` (${escapeHtml(d.negocio)})` : ""} dejó una reseña${d.proyecto ? ` sobre <strong>${escapeHtml(d.proyecto)}</strong>` : ""}:</p>
<p style="margin:0 0 8px;font-size:18px">${"★".repeat(d.estrellas)}${"☆".repeat(5 - d.estrellas)}</p>
<p style="margin:0 0 16px;color:#444;white-space:pre-line">${escapeHtml(d.texto)}</p>
<p style="margin:0;font-size:13px;color:#6b6660">No se publica hasta que la apruebes en el panel, pestaña <strong>Reseñas</strong>.</p>`
  );
}
