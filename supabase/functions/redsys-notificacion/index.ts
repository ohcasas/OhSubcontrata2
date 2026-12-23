// Aviso del banco (Redsys) tras un intento de pago. Se despliega SIN verificación de JWT (el banco no lleva sesión):
//   supabase functions deploy redsys-notificacion --no-verify-jwt
// La firma protege la entrada: sin firma válida no se hace nada. Además se comprueba que el importe y la moneda
// coinciden con lo que calculó el servidor (lo hace catalogo_pago_marcar_ref).
import { clienteServicio } from "../_shared/comun.ts";
import { campo, configuracion, esAutorizada, OP_PREAUTORIZACION, verificar } from "../_shared/redsys.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
  let c;
  try {
    c = configuracion();
  } catch {
    return new Response("TPV sin configurar", { status: 503 });
  }

  const formulario = await req.formData().catch(() => null);
  const params = formulario?.get("Ds_MerchantParameters");
  const firma = formulario?.get("Ds_Signature");
  if (typeof params !== "string" || typeof firma !== "string") return new Response("Faltan datos", { status: 400 });

  const datos = verificar(c.clave, params, firma);
  if (datos === null) return new Response("Firma no válida", { status: 400 });

  const pedido = campo(datos, "Ds_Order") ?? "";
  const respuesta = campo(datos, "Ds_Response");
  const operacion = campo(datos, "Ds_TransactionType");
  const importe = Number(campo(datos, "Ds_Amount"));
  const moneda = campo(datos, "Ds_Currency");
  const autorizacion = campo(datos, "Ds_AuthorisationCode") ?? null;

  const admin = clienteServicio();

  // Idempotencia: el mismo aviso puede llegar más de una vez
  const idEvento = `${pedido}:${operacion}:${respuesta}:${autorizacion ?? ""}`;
  const { error: dup } = await admin.from("redsys_eventos").insert({ id: idEvento, referencia: pedido });
  if (dup) {
    if (dup.code === "23505") return new Response("ya procesado", { status: 200 });
    return new Response("error al registrar el aviso", { status: 500 });
  }

  try {
    // Solo se tratan los avisos de preautorización; confirmar y anular los hace redsys-decidir-pedido y marca el estado él mismo.
    if (operacion === OP_PREAUTORIZACION) {
      if (esAutorizada(respuesta)) {
        if (moneda !== "978" || !Number.isFinite(importe)) throw new Error("Importe o moneda no válidos.");
        const { error } = await admin.rpc("catalogo_pago_marcar_ref", {
          p_referencia: pedido, p_estado: "retenido", p_importe_cents: importe, p_autorizacion: autorizacion,
        });
        if (error) throw error;
      } else {
        const { error } = await admin.rpc("catalogo_pago_marcar_ref", {
          p_referencia: pedido, p_estado: "fallido", p_importe_cents: importe,
        });
        if (error) throw error;
      }
    }
    return new Response("ok", { status: 200 });
  } catch (_e) {
    // Si falla, olvidamos el aviso para que el banco lo reintente
    await admin.from("redsys_eventos").delete().eq("id", idEvento);
    return new Response("error", { status: 500 });
  }
});