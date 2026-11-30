/**
 * Formulario público de la reseña de servicio (navegador). El sitio pone
 * el marcado y los estilos; esto lo hace funcionar.
 *
 *   <div data-rss>
 *     <p data-rss-cargando>Cargando…</p>
 *     <p data-rss-error hidden></p>
 *     <div data-rss-hecha hidden>… <a data-rss-google hidden>…</a></div>
 *     <form data-rss-form hidden>
 *       … <span data-rss-cliente></span> <span data-rss-proyecto-si hidden><span data-rss-proyecto></span></span>
 *       <label data-rss-estrella><input type="radio" name="estrellas" value="1">★</label> … (5)
 *       <textarea name="texto">  <input name="nombre">  <input name="negocio">  <input type="checkbox" name="acepta">
 *       <span data-error="estrellas|texto|nombre|negocio|acepta"></span>
 *       <p data-rss-estado></p>
 *     </form>
 *     <div data-rss-gracias hidden>… <a data-rss-google hidden>…</a></div>
 *   </div>
 *
 *   import { iniciarResenaServicio } from "nucleo-web/resenas-servicio/cliente";
 *   iniciarResenaServicio(document.querySelector("[data-rss]")!);
 *
 * Todo lo que viene del servidor se pone con textContent.
 */
export function iniciarResenaServicio(raiz: HTMLElement, opciones: { endpoint?: string } = {}): void {
  const endpoint = opciones.endpoint ?? "/api/resenas";
  const $ = <T extends Element = HTMLElement>(s: string) => raiz.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string) => [...raiz.querySelectorAll<T>(s)];
  const params = new URLSearchParams(location.search);
  const i = params.get("i") ?? "";
  const t = params.get("t") ?? "";
  const form = $<HTMLFormElement>("[data-rss-form]")!;
  const estado = $("[data-rss-estado]");

  const mostrar = (cual: "form" | "hecha" | "gracias" | "error", mensaje = "") => {
    $("[data-rss-cargando]")?.setAttribute("hidden", "");
    form.hidden = cual !== "form";
    const hecha = $("[data-rss-hecha]");
    const gracias = $("[data-rss-gracias]");
    const error = $("[data-rss-error]");
    if (hecha) hecha.hidden = cual !== "hecha";
    if (gracias) gracias.hidden = cual !== "gracias";
    if (error) {
      error.hidden = cual !== "error";
      error.textContent = mensaje;
    }
  };
  const ponerGoogle = (url: unknown) => {
    for (const a of $$<HTMLAnchorElement>("[data-rss-google]")) {
      if (typeof url === "string" && /^https:\/\//.test(url)) {
        a.href = url;
        a.hidden = false;
      } else a.hidden = true;
    }
  };

  // Estrellas: se pintan hasta la elegida (o la que está bajo el puntero).
  const estrellas = $$<HTMLLabelElement>("[data-rss-estrella]");
  const elegida = () => Number(form.querySelector<HTMLInputElement>('input[name="estrellas"]:checked')?.value ?? 0);
  const pintar = (n: number) => estrellas.forEach((l, k) => l.classList.toggle("llena", k < n));
  estrellas.forEach((l, k) => {
    l.addEventListener("mouseenter", () => pintar(k + 1));
    l.addEventListener("mouseleave", () => pintar(elegida()));
    l.querySelector("input")?.addEventListener("change", () => pintar(elegida()));
  });

  const limpiarErrores = () => $$("[data-error]").forEach((e) => (e.textContent = ""));

  void (async () => {
    if (!i || !t) return mostrar("error", "El enlace no es válido. Revisa que lo hayas copiado completo.");
    try {
      const r = await fetch(`${endpoint}?i=${encodeURIComponent(i)}&t=${encodeURIComponent(t)}`, { headers: { Accept: "application/json" } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return mostrar("error", d.message || "No pudimos abrir tu enlace.");
      $$("[data-rss-cliente]").forEach((e) => (e.textContent = d.cliente || ""));
      $$("[data-rss-proyecto]").forEach((e) => (e.textContent = d.proyecto || ""));
      $$("[data-rss-proyecto-si]").forEach((e) => (e.hidden = !d.proyecto));
      if (d.hecha) {
        ponerGoogle(d.google);
        return mostrar("hecha");
      }
      const nombre = form.elements.namedItem("nombre") as HTMLInputElement | null;
      if (nombre && !nombre.value) nombre.value = d.nombreSugerido || "";
      mostrar("form");
    } catch {
      mostrar("error", "No pudimos conectarnos. Revisa tu internet y vuelve a abrir el enlace.");
    }
  })();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    limpiarErrores();
    const boton = form.querySelector<HTMLButtonElement>('button[type="submit"], button:not([type])');
    const valor = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement | null)?.value ?? "";
    const cuerpo = {
      i,
      t,
      estrellas: elegida(),
      texto: valor("texto"),
      nombre: valor("nombre"),
      negocio: valor("negocio"),
      acepta: (form.elements.namedItem("acepta") as HTMLInputElement | null)?.checked === true,
    };
    if (boton) boton.disabled = true;
    if (estado) {
      estado.textContent = "Enviando…";
      estado.className = estado.className.replace(/\s*(ok|error)\b/g, "");
    }
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        ponerGoogle(d.google);
        mostrar("gracias");
        raiz.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (r.status === 409) return mostrar("hecha");
      for (const [campo, msg] of Object.entries((d.errores ?? {}) as Record<string, string>)) {
        const lugar = $(`[data-error="${campo}"]`);
        if (lugar) lugar.textContent = msg;
      }
      if (estado) {
        estado.textContent = d.message || "No se pudo enviar. Prueba de nuevo.";
        estado.className += " error";
      }
    } catch {
      if (estado) {
        estado.textContent = "No pudimos conectarnos. Revisa tu internet y prueba de nuevo.";
        estado.className += " error";
      }
    } finally {
      if (boton) boton.disabled = false;
    }
  });
}
