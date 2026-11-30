// Asistente de ayuda de la app. Recibe { mensajes: [{rol, texto}] } y devuelve { respuesta }.
//
// Seguridad y datos:
//  - Exige sesión (verify_jwt) y llama a asistente_permitir(): interruptor apagado por defecto + límite diario.
//  - No guarda ninguna conversación. No añade a la pregunta ningún dato de la persona (ni nombre ni pedidos).
//  - Si el texto parece contener un dato sensible (tarjeta, IBAN, DNI/NIE) NO se envía a la IA.
//  - Secretos (se guardan en Supabase, nunca en la app ni en el chat):  ANTHROPIC_API_KEY  y, opcional, ASISTENTE_MODELO.
import { clienteUsuario, cors, json, mensajeError } from "../_shared/comun.ts";
import { BASE, INSTRUCCIONES } from "./base.ts";

const MAX_MENSAJES = 8;
const MAX_CARACTERES = 500;
const MODELO_POR_DEFECTO = "claude-haiku-5-5";

const SENSIBLE = [
  /(?:\d[ -]?){13,19}/, // tarjeta o número largo
  /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}[ ]?[A-Z0-9]{0,3}\b/i, // IBAN
  /\b\d{8}[ -]?[A-Za-z]\b/, // DNI
  /\b[XYZ][ -]?\d{7}[ -]?[A-Za-z]\b/i, // NIE
];

type Mensaje = { rol: "usuario" | "asistente"; texto: string };

function limpiar(entrada: unknown): Mensaje[] | null {
  if (!Array.isArray(entrada) || entrada.length === 0) return null;
  const lista: Mensaje[] = [];
  for (const m of entrada.slice(-MAX_MENSAJES)) {
    if (!m || typeof m !== "object") return null;
    const rol = (m as Mensaje).rol;
    const texto = (m as Mensaje).texto;
    if ((rol !== "usuario" && rol !== "asistente") || typeof texto !== "string") return null;
    lista.push({ rol, texto: texto.slice(0, MAX_CARACTERES).trim() });
  }
  // Tiene que empezar y acabar con una pregunta de la persona, alternando
  while (lista.length > 0 && lista[0].rol !== "usuario") lista.shift();
  if (lista.length === 0 || lista[lista.length - 1].rol !== "usuario") return null;
  for (let i = 1; i < lista.length; i++) if (lista[i].rol === lista[i - 1].rol) return null;
  if (lista.some((m) => m.texto === "")) return null;
  return lista;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const mensajes = limpiar((await req.json().catch(() => ({})))?.mensajes);
    if (!mensajes) return json({ error: "Escribe tu pregunta." }, 400);

    // Datos sensibles: no se envían a la IA
    if (mensajes.some((m) => m.rol === "usuario" && SENSIBLE.some((r) => r.test(m.texto)))) {
      return json({
        respuesta:
          "Parece que has escrito un dato personal (como un DNI, una tarjeta o una cuenta). Por tu seguridad no lo compartas aquí. Vuelve a escribir tu pregunta sin ese dato.",
      });
    }

    // Interruptor + límite diario (con la sesión de la persona)
    const { error: errPermiso } = await clienteUsuario(req).rpc("asistente_permitir");
    if (errPermiso) return json({ error: mensajeError(errPermiso) }, 403);

    const clave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!clave) return json({ error: "El asistente todavía no está configurado." }, 503);

    const control = new AbortController();
    const reloj = setTimeout(() => control.abort(), 20000);
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: control.signal,
      headers: { "x-api-key": clave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("ASISTENTE_MODELO") ?? MODELO_POR_DEFECTO,
        max_tokens: 450,
        temperature: 0.2,
        system: `${INSTRUCCIONES}\n\n${BASE}`,
        messages: mensajes.map((m) => ({ role: m.rol === "usuario" ? "user" : "assistant", content: m.texto })),
      }),
    }).finally(() => clearTimeout(reloj));

    if (!r.ok) return json({ error: "El asistente no está disponible ahora mismo. Inténtalo en unos minutos." }, 502);
    const datos = await r.json();
    const texto = (datos?.content ?? []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("\n").trim();
    if (!texto) return json({ error: "No he podido responder. Prueba a preguntarlo de otra forma." }, 502);
    return json({ respuesta: texto.slice(0, 1500) });
  } catch (e) {
    return json({ error: mensajeError(e) }, 500);
  }
});