// TPV virtual del Banco Santander (Redsys). Firma HMAC SHA-256 (HMAC_SHA256_V1).
// Este archivo no contiene ningún dato del comercio: todo sale de secretos de Supabase (ver docs/pagos/PREPARACION_TPV_SANTANDER.md):
//   REDSYS_MERCHANT_CODE  código de comercio (FUC)
//   REDSYS_TERMINAL       terminal (normalmente 1)
//   REDSYS_SECRET_KEY     clave secreta de firma (SHA-256), en base64, tal como la da el banco
//   REDSYS_ENTORNO        "test" (sis-t) o "produccion" (sis). Si no está definido, se usa "test".
import { createCipheriv, createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

export const VERSION_FIRMA = "HMAC_SHA256_V1";

// Tipos de operación (Ds_Merchant_TransactionType)
export const OP_PREAUTORIZACION = "1";
export const OP_CONFIRMACION = "2";
export const OP_ANULACION_PREAUTORIZACION = "9";

export type Entorno = "test" | "produccion";

export function entorno(): Entorno {
  return Deno.env.get("REDSYS_ENTORNO") === "produccion" ? "produccion" : "test";
}

export function urlsRedsys(e: Entorno = entorno()) {
  return e === "produccion"
    ? { pago: "https://sis.redsys.es/sis/realizarPago", rest: "https://sis.redsys.es/sis/rest/trataPeticionREST" }
    : { pago: "https://sis-t.redsys.es:25443/sis/realizarPago", rest: "https://sis-t.redsys.es:25443/sis/rest/trataPeticionREST" };
}

export function configuracion() {
  const comercio = Deno.env.get("REDSYS_MERCHANT_CODE");
  const terminal = Deno.env.get("REDSYS_TERMINAL");
  const clave = Deno.env.get("REDSYS_SECRET_KEY");
  if (!comercio || !terminal || !clave) {
    throw new Error("Falta configurar el TPV del banco en Supabase (REDSYS_MERCHANT_CODE, REDSYS_TERMINAL y REDSYS_SECRET_KEY).");
  }
  return { comercio, terminal, clave };
}

/** Clave de la operación: 3DES-CBC (IV a ceros, relleno de ceros) del número de pedido con la clave del comercio. */
export function claveDeOperacion(claveBase64: string, pedido: string): Buffer {
  const clave = Buffer.from(claveBase64, "base64");
  const cifrador = createCipheriv("des-ede3-cbc", clave, Buffer.alloc(8, 0));
  cifrador.setAutoPadding(false);
  const bruto = Buffer.from(pedido, "utf8");
  const relleno = (8 - (bruto.length % 8)) % 8;
  const datos = Buffer.concat([bruto, Buffer.alloc(relleno, 0)]);
  return Buffer.concat([cifrador.update(datos), cifrador.final()]);
}

export function firmar(claveBase64: string, pedido: string, parametrosBase64: string): string {
  return createHmac("sha256", claveDeOperacion(claveBase64, pedido)).update(parametrosBase64, "utf8").digest("base64");
}

export function codificarParametros(p: Record<string, string>): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64");
}

export function decodificarParametros(b64: string): Record<string, string> {
  // Redsys puede enviar base64 normal o «url-safe»
  const normal = b64.replace(/-/g, "+").replace(/_/g, "/");
  const obj = JSON.parse(Buffer.from(normal, "base64").toString("utf8"));
  if (obj === null || typeof obj !== "object") throw new Error("Parámetros no válidos.");
  return obj as Record<string, string>;
}

/** Los nombres de los parámetros de respuesta cambian entre mayúsculas y minúsculas según el canal. */
export function campo(p: Record<string, string>, nombre: string): string | undefined {
  const k = Object.keys(p).find((x) => x.toLowerCase() === nombre.toLowerCase());
  return k === undefined ? undefined : String(p[k]);
}

function normalizarFirma(f: string): string {
  return f.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
}

/** Comprueba la firma de un aviso o de una respuesta. Devuelve los parámetros solo si la firma es correcta. */
export function verificar(claveBase64: string, parametrosBase64: string, firma: string): Record<string, string> | null {
  let p: Record<string, string>;
  try {
    p = decodificarParametros(parametrosBase64);
  } catch {
    return null;
  }
  const pedido = campo(p, "Ds_Order");
  if (!pedido) return null;
  const esperada = Buffer.from(normalizarFirma(firmar(claveBase64, pedido, parametrosBase64)));
  const recibida = Buffer.from(normalizarFirma(firma));
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  return p;
}

/** Número de pedido: 4 cifras (mes y día) y 8 caracteres al azar. Redsys exige 4 cifras al principio y 12 como máximo. */
export function nuevaReferencia(ahora = new Date()): string {
  const mmdd = String(ahora.getUTCMonth() + 1).padStart(2, "0") + String(ahora.getUTCDate()).padStart(2, "0");
  const letras = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const azar = crypto.getRandomValues(new Uint8Array(8));
  return mmdd + Array.from(azar, (b) => letras[b % letras.length]).join("");
}

/** ¿La respuesta del banco es una autorización? (código numérico de 0 a 99) */
export function esAutorizada(respuesta: string | undefined): boolean {
  return respuesta !== undefined && /^\d{1,4}$/.test(respuesta) && Number(respuesta) >= 0 && Number(respuesta) <= 99;
}

/** Operación directa servidor a servidor (confirmar o anular una preautorización). */
export async function operacionRest(pedido: string, importeCents: number, tipo: string): Promise<Record<string, string>> {
  const c = configuracion();
  const params = codificarParametros({
    DS_MERCHANT_AMOUNT: String(importeCents),
    DS_MERCHANT_ORDER: pedido,
    DS_MERCHANT_MERCHANTCODE: c.comercio,
    DS_MERCHANT_CURRENCY: "978",
    DS_MERCHANT_TRANSACTIONTYPE: tipo,
    DS_MERCHANT_TERMINAL: c.terminal,
  });
  const cuerpo = { Ds_SignatureVersion: VERSION_FIRMA, Ds_MerchantParameters: params, Ds_Signature: firmar(c.clave, pedido, params) };
  const r = await fetch(urlsRedsys().rest, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  if (!r.ok) throw new Error("El banco no ha respondido correctamente. Inténtalo de nuevo en unos minutos.");
  const resp = await r.json() as { Ds_MerchantParameters?: string; Ds_Signature?: string; errorCode?: string };
  if (!resp.Ds_MerchantParameters || !resp.Ds_Signature) {
    throw new Error(`El banco ha rechazado la operación${resp.errorCode ? ` (código ${resp.errorCode})` : ""}.`);
  }
  const datos = verificar(c.clave, resp.Ds_MerchantParameters, resp.Ds_Signature);
  if (datos === null) throw new Error("La respuesta del banco no tiene una firma válida.");
  return datos;
}